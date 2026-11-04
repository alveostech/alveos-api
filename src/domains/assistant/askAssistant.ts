import { listDepartmentRecurringProblems } from "$domains/issues/listDepartmentRecurringProblems"
import { ISSUE_WITH, toListItem } from "$domains/issues/issues"
import { semanticSearchKnowledge } from "$domains/knowledge/semanticSearchKnowledge"
import { JsonSchemaFastifyInstance } from "$types"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { ISSUE_STATUS_KIND } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { issueInReachOf, issueVisibleTo } from "$utils/auth/issueVisibility"
import { requireRole } from "$utils/auth/securityHook"
import { LlmUnavailableError, generateText } from "$utils/llm"
import service from "$utils/service"

const issuesService = service("issues")
const departmentsService = service("departments")
const usersService = service("users")

const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const MAX_ISSUES_PER_LIST = 40
const MAX_KNOWLEDGE_ITEMS = 5

const SYSTEM_PROMPT = `You are Alvy, the assistant inside Alveos, a platform where support and operations teams handle issues and keep a knowledge base.
Answer the person's question using only the data in the prompt: their issues, their departments' week, recurring problems and knowledge base passages.
- Be concise and practical: lead with what needs attention, then the details. Markdown, short lists, no tables.
- When you use a knowledge base passage, cite its item number in square brackets, e.g. [2]: the app shows those passages under the answer.
- Refer to issues by their key (e.g. SUP-12) and title, exactly as listed: the app turns keys into links.
- An issue is overdue when its due date is past; its SLA is breached when "SLA due" is past and it isn't paused.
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
  userId: number
  organizationId: number
  question: string
  history?: AssistantExchange[]
}

/**
 * What Alvy answers from, from what the person can see in the organization: the issues assigned to them,
 * their departments' issues of the last week, recurring problems and the knowledge base. The request for
 * the model, plus the issue links and knowledge sources that go with the answer.
 */
export const assistantContext = async({ userId, organizationId, question, history = [] }: AskAssistantInput) => {
  const now = new Date()
  const departments = await departmentsService.list({
    where: { organizationId, departmentUsers: { organizationUser: { userId, blocked: false } } },
    columns: { id: true, name: true },
  })
  const departmentIds = departments.map(({ id }) => id)
  const inOrganization = { department: { organizationId } }

  const [user, mine, week, recurring, knowledge] = await Promise.all([
    usersService.getOrFail(userId),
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
    `Their departments: ${departments.map(({ name }) => name).join(", ") || "none"}.`,
    `# Open issues assigned to them (${mineItems.length})\n${mineItems.map(issueLine).join("\n") || "(none)"}`,
    `# Their departments' issues opened in the last 7 days (${weekItems.length}, ${closedThisWeek} already closed)\n${weekItems.map(issueLine).join("\n") || "(none)"}`,
    `# Recurring problems this week\n${recurringLines.join("\n") || "(none)"}`,
    `# Knowledge base passages for the question\n${passages.join("\n\n") || "(none found)"}`,
    history.length > 0
      ? `# Earlier in this conversation\n${history.slice(-MAX_HISTORY).map(exchange => `**Question:** ${exchange.question}\n\n**Your answer:** ${exchange.answer}`).join("\n\n---\n\n")}`
      : null,
    `# Question\n${question}`,
  ].filter(Boolean).join("\n\n")

  const links = new Map<string, IssueLink>()
  for (const issue of [...mineItems, ...weekItems]) {
    links.set(issue.key, { key: issue.key, issueId: issue.id })
  }
  return {
    request: {
      system: SYSTEM_PROMPT,
      prompt,
      usage: { organizationId, userId, operation: AI_USAGE_OPERATION.ASSISTANT },
      maxTokens: 4000,
    },
    links: [...links.values()],
    sources,
  }
}

/** Alvy's whole answer to a question, with the issue links and knowledge sources that go with it. */
export const askAssistant = async(input: AskAssistantInput) => {
  const { request, links, sources } = await assistantContext(input)
  const answer = await generateText(request)
  return { answer: answer.trim(), links, sources }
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
  },
  required: ["handler", "question"],
} as const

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
          },
          required: ["answer", "links", "sources"],
        },
        503: {
          type: "object",
          properties: { message: { type: "string" } },
          required: ["message"],
        },
      },
    },
    handler: async(req, reply) => {
      let result: Awaited<ReturnType<typeof askAssistant>>
      try {
        result = await askAssistant({ userId: req.user?.id ?? 0, organizationId: req.body.handler.targetOrganizationId, question: req.body.question, history: req.body.history })
      } catch (error) {
        if (error instanceof LlmUnavailableError) {
          return reply.status(503).send({ message: error.message })
        }
        throw error
      }
      return reply.send(result)
    },
  })
}
