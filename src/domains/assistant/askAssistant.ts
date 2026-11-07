import { MAX_CONVERSATION_ACTIONS, conversationActionsSection } from "./actions"
import { assistantActionSchema, type AssistantActionView } from "./actions/view"
import { conversationMemory, finishExchange, findConversation, startExchange, withNewFiles } from "./conversations"
import { MAX_CONVERSATION_FILES, conversationFiles } from "./files"
import type { startLiveAnswer } from "./liveAnswers"
import { KNOWLEDGE_SOURCE_SCHEMA } from "./schema"
import { assistantTools } from "./tools"
import { listDepartmentRecurringProblems } from "$domains/issues/listDepartmentRecurringProblems"
import { ISSUE_WITH, toListItem } from "$domains/issues/issues"
import { semanticSearchKnowledge } from "$domains/knowledge/semanticSearchKnowledge"
import type { FromSchema } from "json-schema-to-ts"
import type { UserSchema } from "$schemas/UsersTable"
import { JsonSchemaFastifyInstance } from "$types"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import type { AssistantIssueLink } from "$types/assistant"
import { ISSUE_STATUS_KIND } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { issueInReachOf, issueVisibleTo } from "$utils/auth/issueVisibility"
import { requireRole } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { LlmUnavailableError, streamTextWithTools } from "$utils/llm"
import service from "$utils/service"
import { messageSchema } from "$domains/issueStatuses/statuses"

const issuesService = service("issues")
const departmentsService = service("departments")
const organizationsService = service("organizations")

const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const MAX_ISSUES_PER_LIST = 40
const MAX_KNOWLEDGE_ITEMS = 5

const SYSTEM_PROMPT = `You are Alvy, the assistant inside Alveos, a platform where support and operations teams handle issues and keep a knowledge base.
Answer the person's question using only the data in the prompt: their issues, their departments' week, recurring problems, knowledge base passages and the files they shared.
- Be concise and practical: lead with what needs attention, then the details. Markdown, short lists, no tables.
- When you use a knowledge base passage, cite its item number in square brackets, e.g. [2]: the app shows those passages under the answer.
- Refer to issues by their key (e.g. SUP-12) and title, exactly as listed: the app turns keys into links.
- An issue is overdue when its due date is past; its SLA is breached when "SLA due" is past and it isn't paused.
- The files they shared come with their text, or as images: when the question is about a file, answer from it, and name the file you draw on.
- You have tools: look things up (the knowledge base, an issue, a department's options) when the prompt doesn't have what you need.
- You can also propose actions: creating or updating issues, writing an article draft, updating an article, adding a shared document to the knowledge base.
  Propose only what the person asks for or clearly wants (e.g. "open tickets for these problems"); when unsure, ask first.
  Nothing happens until the person confirms it in the app, which shows each proposal with all its details under your answer:
  say in a line what you proposed and why, without repeating its details, and never that it's done.
  A proposal refused for permissions can't be done by this person: say so, don't retry it.
- If the data doesn't answer the question, say so plainly and suggest where to look. Never invent issues, people or numbers.
- The question may follow up on earlier exchanges of the same conversation: read it in their light.
- Answer in the language of the question.`

type IssueRow = ReturnType<typeof toListItem>

const issueLine = (issue: IssueRow) => [
  `- ${issue.key} "${issue.title}"`,
  `status ${issue.status.name} (${issue.status.kind})`,
  `priority ${issue.priority}`,
  `department ${issue.department.name}`,
  issue.assignee ? `assignee ${issue.assignee.name}` : "unassigned",
  issue.due ? `due ${issue.due}` : null,
  issue.sla ? `SLA due ${issue.sla.dueAt}${issue.sla.paused ? " (paused)" : ""}` : null,
].filter(Boolean).join(", ")

/** An earlier question of the same conversation and Alvy's answer, oldest first. */
type AssistantExchange = { question: string, answer: string }

// a follow-up needs the last few exchanges, not the whole chat
const MAX_HISTORY = 6

/** Every issue key the context names, so the frontend can link them in the answer. */
type IssueLink = AssistantIssueLink

export type AskAssistantInput = {
  user: UserSchema
  organizationId: number
  question: string
  history?: AssistantExchange[]
  /**
   * A quick question: every file shared in the conversation so far, the question's own included.
   * A saved conversation: only the files sent with this question.
   */
  fileIds?: number[]
  /** Every action Alvy proposed in the conversation so far, so a follow-up knows how they stand. */
  actionIds?: number[]
  /** A saved conversation to continue: its history, files and actions are read from the database. */
  conversationId?: number
  /** Without `conversationId`: start a saved conversation with this question (the Alvy page), not a quick one (the home). */
  save?: boolean
  /** The department the person is working in (one of theirs): the default for the issues Alvy proposes, and what it weighs first. */
  departmentId?: number
}

/**
 * What Alvy answers from, from what the person can see in the organization: the issues assigned to them,
 * their departments' issues of the last week, recurring problems and the knowledge base. The request for
 * the model, plus the issue links and knowledge sources that go with the answer.
 */
export const assistantContext = async({ user, organizationId, question, history = [], fileIds = [], actionIds = [], departmentId }: AskAssistantInput) => {
  const userId = user.id
  const files = await conversationFiles({ userId, organizationId, fileIds })
  if (files.error) {
    return files
  }

  const now = new Date()
  const departments = await departmentsService.list({
    where: { organizationId, departmentUsers: { organizationUser: { userId, blocked: false } } },
    columns: { id: true, name: true },
  })
  const departmentIds = departments.map(({ id }) => id)
  const focused = departmentId === undefined ? null : departments.find(({ id }) => id === departmentId)
  if (focused === undefined) {
    return fail(400, `Department ${departmentId} isn't one of yours`)
  }
  const inOrganization = { department: { organizationId } }

  const [organization, earlierActions, mine, week, recurring, knowledge] = await Promise.all([
    organizationsService.getOrFail(organizationId),
    conversationActionsSection({ user, organizationId }, actionIds),
    issuesService.list({
      where: { assigneeId: userId, ...inOrganization, status: { kind: { ne: ISSUE_STATUS_KIND.DONE } }, AND: [issueInReachOf(userId)] },
      with: ISSUE_WITH,
      orderBy: { due: "asc", id: "asc" },
      limit: MAX_ISSUES_PER_LIST,
    }),
    departmentIds.length > 0
      ? issuesService.list({
        where: { departmentId: { in: departmentIds }, openedAt: { gte: new Date(now.getTime() - WEEK_MS) }, AND: [issueVisibleTo(userId)] },
        with: ISSUE_WITH,
        orderBy: { openedAt: "desc", id: "desc" },
        limit: MAX_ISSUES_PER_LIST,
      })
      : [],
    Promise.all(departments.map(async department => ({
      department,
      problems: await listDepartmentRecurringProblems({ departmentId: department.id, userId, now }) ?? [],
    }))),
    semanticSearchKnowledge({ userId, organizationId, q: question, nItems: MAX_KNOWLEDGE_ITEMS }).catch((error: unknown) => {
      console.error("Assistant knowledge search failed", error)
      return { items: [] }
    }),
  ])

  const mineItems = mine.map(row => toListItem(row))
  const weekItems = week.map(row => toListItem(row))
  const closedThisWeek = week.filter(row => row.closedAt && now.getTime() - row.closedAt.getTime() < WEEK_MS).length

  const recurringLines = recurring.flatMap(({ department, problems }) => problems.map(problem =>
    `- ${department.name}: "${problem.title}", ${problem.occurrences} issues this week, ${problem.article ? `covered by the article "${problem.article.title}"` : "no article covers it"}`))
  // numbered as the model cites them and the frontend shows them; a keyword-only match has no passage
  const sources = knowledge.items.map((item, index) => ({
    number: index + 1,
    id: item.id,
    type: item.type,
    title: item.title,
    departmentId: item.departmentId,
    folderId: item.folderId,
    url: item.url,
    snippets: item.snippets,
  }))
  const passages = sources.map(source => [
    `## [${source.number}] ${source.title}`,
    ...source.snippets.map(snippet => `${snippet.headingPath ? `### ${snippet.headingPath}\n` : ""}${snippet.text}`),
  ].join("\n\n"))

  const prompt = [
    `Person: ${user.name}. Now: ${now.toISOString().slice(0, 16).replace("T", " ")} UTC.`,
    `Organization: ${organization.name}. Their departments: ${departments.map(({ id, name }) => `${name} (id ${id})`).join(", ") || "none"}.`,
    focused
      ? `They're working in ${focused.name} (id ${focused.id}): propose issues there unless the question points elsewhere, and weigh its issues and knowledge first.`
      : null,
    `# Open issues assigned to them (${mineItems.length})\n${mineItems.map(issueLine).join("\n") || "(none)"}`,
    `# Their departments' issues opened in the last 7 days (${weekItems.length}, ${closedThisWeek} already closed)\n${weekItems.map(issueLine).join("\n") || "(none)"}`,
    `# Recurring problems this week\n${recurringLines.join("\n") || "(none)"}`,
    `# Knowledge base passages for the question\n${passages.join("\n\n") || "(none found)"}`,
    files.data.section,
    earlierActions,
    history.length > 0
      ? `# Earlier in this conversation\n${history.slice(-MAX_HISTORY).map(exchange => `**Question:** ${exchange.question}\n\n**Your answer:** ${exchange.answer}`).join("\n\n---\n\n")}`
      : null,
    `# Question\n${question}`,
  ].filter(Boolean).join("\n\n")

  const links = new Map<string, IssueLink>()
  for (const issue of [...mineItems, ...weekItems]) {
    links.set(issue.key, { key: issue.key, issueId: issue.id })
  }
  return ok({
    request: {
      system: SYSTEM_PROMPT,
      prompt,
      images: files.data.images,
      usage: { organizationId, userId, operation: AI_USAGE_OPERATION.ASSISTANT },
      // room for tool calls (an article's content) besides the answer
      maxTokens: 16000,
    },
    links: [...links.values()],
    sources,
  })
}

type AssistantContext = NonNullable<Awaited<ReturnType<typeof assistantContext>>["data"]>

/** What hears Alvy's answer as it's made: its text, each tool it calls, each action it proposes. */
export type AnswerHandlers = {
  onText?: (delta: string) => void
  onToolCall?: (name: string) => void
  onAction?: (action: AssistantActionView) => void
}

/**
 * Alvy's whole answer from its context, looking things up and proposing actions as it goes, with the
 * issue links, knowledge sources and proposed actions that go with it.
 */
export const answerFrom = async(
  { request, links, sources }: AssistantContext,
  { user, organizationId, exchangeId = null, fileIds = [] }: Pick<AskAssistantInput, "user" | "organizationId" | "fileIds"> & { exchangeId?: number | null },
  { onText = () => {}, onToolCall, onAction }: AnswerHandlers = {},
  signal?: AbortSignal,
) => {
  const actions: AssistantActionView[] = []
  const tools = await assistantTools({
    user,
    organizationId,
    exchangeId,
    fileIds,
    onAction: action => {
      actions.push(action)
      onAction?.(action)
    },
  })
  const answer = await streamTextWithTools({ ...request, tools }, { onText, onToolCall: name => onToolCall?.(name) }, signal)
  return { answer: answer.trim(), links, sources, actions }
}

/**
 * Gets a question ready to answer: its context and, in a saved conversation, the question saved (in a
 * new conversation without `conversationId`). `fileIds` are all the conversation's files Alvy reads.
 */
export const startAsk = async(input: AskAssistantInput) => {
  if (input.conversationId === undefined && input.save !== true) {
    const context = await assistantContext(input)
    return context.error ? context : ok({ context: context.data, fileIds: input.fileIds ?? [], saved: null })
  }
  const owner = { userId: input.user.id, organizationId: input.organizationId }
  const conversation = input.conversationId === undefined ? null : await findConversation(owner, input.conversationId)
  if (input.conversationId !== undefined && !conversation) {
    return fail(404, `Conversation ${input.conversationId} not found`)
  }
  const memory = conversation ? await conversationMemory(conversation.id) : { history: [], fileIds: [], actionIds: [] }
  const added = (input.fileIds ?? []).filter(id => !memory.fileIds.includes(id))
  const fileIds = withNewFiles(memory.fileIds, added)
  const context = await assistantContext({ ...input, history: memory.history, fileIds, actionIds: memory.actionIds })
  if (context.error) {
    return context
  }
  const saved = await startExchange(owner, { conversationId: conversation?.id ?? null, question: input.question, fileIds: added })
  return saved.error ? saved : ok({ context: context.data, fileIds, saved: saved.data })
}

type StartedAsk = NonNullable<Awaited<ReturnType<typeof startAsk>>["data"]>

/** The saved conversation a question went in, for the app to continue it; null for a quick question. */
export const conversationRefOf = ({ saved }: StartedAsk) =>
  saved && { id: saved.conversation.id, title: saved.conversation.title, exchangeId: saved.exchange.id }

/** Alvy's whole answer to a started question, saved with it in a saved conversation. */
export const answerStarted = async(started: StartedAsk, input: AskAssistantInput, handlers?: AnswerHandlers, signal?: AbortSignal) => {
  const exchangeId = started.saved?.exchange.id ?? null
  try {
    const answer = await answerFrom(started.context, { ...input, exchangeId, fileIds: started.fileIds }, handlers, signal)
    if (exchangeId !== null) {
      await finishExchange(exchangeId, answer)
    }
    return answer
  } catch (error) {
    if (exchangeId !== null) {
      await finishExchange(exchangeId, null)
    }
    throw error
  }
}

/**
 * Answers a saved question as a live answer: written whether the person stays or leaves (they can follow it
 * again with `joinLiveAnswer`), and saved at the end. Stopped by the person, it keeps what was written so far.
 * Never throws: the end is `live.finish`'s `done` or `error`.
 */
export const answerLive = async(started: StartedAsk, input: AskAssistantInput, live: ReturnType<typeof startLiveAnswer>) => {
  try {
    const answer = await answerStarted(started, input, {
      onText: text => live.publish({ event: "delta", data: { text } }),
      onToolCall: name => live.publish({ event: "tool", data: { name } }),
      onAction: action => live.publish({ event: "action", data: action }),
    }, live.signal)
    live.finish({ event: "done", data: answer })
  } catch (error) {
    const exchangeId = started.saved?.exchange.id
    if (live.stopped && exchangeId !== undefined) {
      const { text, actions } = live.snapshot
      const answer = { answer: text.trim(), links: started.context.links, sources: started.context.sources, actions }
      // over the FAILED that answerStarted saved
      await finishExchange(exchangeId, answer)
      live.finish({ event: "done", data: answer })
      return
    }
    if (!(error instanceof LlmUnavailableError)) {
      console.error("Assistant answer failed", error)
    }
    live.finish({ event: "error", data: { reason: error instanceof LlmUnavailableError ? "unavailable" : "failed" } })
  }
}

/** Alvy's whole answer to a question, at once. */
export const askAssistant = async(input: AskAssistantInput) => {
  const started = await startAsk(input)
  if (started.error) {
    return started
  }
  return ok({ ...await answerStarted(started.data, input), conversation: conversationRefOf(started.data) })
}

/** The body of both `askAssistant` and `askAssistantStream`. */
export const ASK_ASSISTANT_BODY = {
  type: "object",
  properties: {
    handler: {
      type: "object",
      properties: { targetOrganizationId: { type: "number" } },
      required: ["targetOrganizationId"],
    },
    question: { type: "string", minLength: 1, maxLength: 2000 },
    // the conversation so far, oldest first: only the last few are used
    history: {
      type: "array",
      maxItems: 50,
      items: {
        type: "object",
        properties: {
          question: { type: "string", maxLength: 2000 },
          answer: { type: "string", maxLength: 20000 },
        },
        required: ["question", "answer"],
        additionalProperties: false,
      },
    },
    // ids from `createAssistantFile`, uploaded and confirmed: every file of the conversation, not only the question's
    fileIds: { type: "array", maxItems: MAX_CONVERSATION_FILES, items: { type: "number" } },
    // the ids of the actions proposed in the conversation so far
    actionIds: { type: "array", maxItems: MAX_CONVERSATION_ACTIONS, items: { type: "number" } },
    // a saved conversation to continue: `history` and `actionIds` are then ignored, and `fileIds` are only the question's
    conversationId: { type: "number" },
    // without `conversationId`: save the conversation this question starts
    save: { type: "boolean" },
    // one of the person's departments, picked in the composer: the default for the issues Alvy proposes
    departmentId: { type: "number" },
  },
  required: ["handler", "question"],
} as const

type AskAssistantBody = FromSchema<typeof ASK_ASSISTANT_BODY>

/** The saved conversation a question went in (`conversation` of `askAssistant`, the `conversation` event of the stream). */
export const CONVERSATION_REF_SCHEMA = {
  type: "object",
  properties: { id: { type: "number" }, title: { type: "string" }, exchangeId: { type: "number" } },
  required: ["id", "title", "exchangeId"],
} as const

/** A route's request as `askAssistant`'s input; both routes require a member, so there's always a user. */
export const askAssistantInput = (user: UserSchema | null, body: AskAssistantBody): AskAssistantInput => {
  if (!user) {
    throw new Error("The assistant routes require a signed-in user")
  }
  return {
    user,
    organizationId: body.handler.targetOrganizationId,
    question: body.question,
    history: body.history,
    fileIds: body.fileIds,
    actionIds: body.actionIds,
    conversationId: body.conversationId,
    save: body.save,
    departmentId: body.departmentId,
  }
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/ask",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["assistant"],
      operationId: "askAssistant",
      summary: "Ask the assistant about my issues, my departments' week and the knowledge base",
      body: ASK_ASSISTANT_BODY,
      response: {
        200: {
          type: "object",
          properties: {
            // Markdown; issue keys in it match `links`
            answer: { type: "string" },
            links: {
              type: "array",
              items: {
                type: "object",
                properties: { key: { type: "string" }, issueId: { type: "number" } },
                required: ["key", "issueId"],
              },
            },
            // the knowledge base items and passages (chunks) the answer could draw on, numbered as it cites them
            sources: { type: "array", items: KNOWLEDGE_SOURCE_SCHEMA },
            // proposed while answering: each waits for the person to confirm it (`confirmAssistantAction`)
            actions: { type: "array", items: assistantActionSchema },
            // the saved conversation it went in; null for a quick question
            conversation: { anyOf: [CONVERSATION_REF_SCHEMA, { type: "null" }] },
          },
          required: ["answer", "links", "sources", "actions", "conversation"],
        },
        400: messageSchema,
        404: messageSchema,
        409: messageSchema,
        503: messageSchema,
      },
    },
    handler: async(req, reply) => {
      let result: Awaited<ReturnType<typeof askAssistant>>
      try {
        result = await askAssistant(askAssistantInput(req.user, req.body))
      } catch (error) {
        if (error instanceof LlmUnavailableError) {
          return reply.status(503).send({ message: error.message })
        }
        throw error
      }
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
