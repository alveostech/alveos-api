import { MAX_CONVERSATION_ACTIONS, conversationActionsSection } from "./actions"
import { assistantActionSchema, type AssistantActionView } from "./actions/view"
import { MAX_CONVERSATION_FILES, conversationFiles } from "./files"
import { assistantTools } from "./tools"
import { listDepartmentRecurringProblems } from "$domains/issues/listDepartmentRecurringProblems"
import { ISSUE_WITH, toListItem } from "$domains/issues/issues"
import { semanticSearchKnowledge } from "$domains/knowledge/semanticSearchKnowledge"
import type { FromSchema } from "json-schema-to-ts"
import type { UserSchema } from "$schemas/UsersTable"
import { JsonSchemaFastifyInstance } from "$types"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { ISSUE_STATUS_KIND } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { issueInReachOf, issueVisibleTo } from "$utils/auth/issueVisibility"
import { requireRole } from "$utils/auth/securityHook"
import { ok } from "$utils/actionResult"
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
type IssueLink = { key: string, issueId: number }

export type AskAssistantInput = {
  user: UserSchema
  organizationId: number
  question: string
  history?: AssistantExchange[]
  /** Every file shared in the conversation so far, the question's own included. */
  fileIds?: number[]
  /** Every action Alvy proposed in the conversation so far, so a follow-up knows how they stand. */
  actionIds?: number[]
}

/**
 * What Alvy answers from, from what the person can see in the organization: the issues assigned to them,
 * their departments' issues of the last week, recurring problems and the knowledge base. The request for
 * the model, plus the issue links and knowledge sources that go with the answer.
 */
export const assistantContext = async({ user, organizationId, question, history = [], fileIds = [], actionIds = [] }: AskAssistantInput) => {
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
  { user, organizationId }: Pick<AskAssistantInput, "user" | "organizationId">,
  { onText = () => {}, onToolCall, onAction }: AnswerHandlers = {},
  signal?: AbortSignal,
) => {
  const actions: AssistantActionView[] = []
  const tools = await assistantTools({
    user,
    organizationId,
    onAction: action => {
      actions.push(action)
      onAction?.(action)
    },
  })
  const answer = await streamTextWithTools({ ...request, tools }, { onText, onToolCall: name => onToolCall?.(name) }, signal)
  return { answer: answer.trim(), links, sources, actions }
}

/** Alvy's whole answer to a question, at once. */
export const askAssistant = async(input: AskAssistantInput) => {
  const context = await assistantContext(input)
  return context.error ? context : ok(await answerFrom(context.data, input))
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
  },
  required: ["handler", "question"],
} as const

type AskAssistantBody = FromSchema<typeof ASK_ASSISTANT_BODY>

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
            sources: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  number: { type: "number" },
                  id: { type: "number" },
                  type: { type: "string", enum: ["ARTICLE", "DOCUMENT", "WEBSITE"] },
                  title: { type: "string" },
                  departmentId: { type: ["number", "null"] },
                  folderId: { type: ["number", "null"] },
                  url: { type: ["string", "null"] },
                  snippets: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: { headingPath: { type: ["string", "null"] }, text: { type: "string" } },
                      required: ["headingPath", "text"],
                    },
                  },
                },
                required: ["number", "id", "type", "title", "departmentId", "folderId", "url", "snippets"],
              },
            },
            // proposed while answering: each waits for the person to confirm it (`confirmAssistantAction`)
            actions: { type: "array", items: assistantActionSchema },
          },
          required: ["answer", "links", "sources", "actions"],
        },
        404: messageSchema,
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
