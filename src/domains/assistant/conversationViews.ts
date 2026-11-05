import { ISSUE_WITH, toListItem } from "$domains/issues/issues"
import type { AssistantActionSchema } from "$schemas/AssistantActionsTable"
import { ASSISTANT_ACTION_STATUS, ASSISTANT_ACTION_TYPE } from "$types/assistant"
import { issueVisibleTo } from "$utils/auth/issueVisibility"
import service from "$utils/service"
import { assistantActionSchema, toActionView } from "./actions/view"
import { ASSISTANT_FILE_COLUMNS } from "./files"
import { KNOWLEDGE_SOURCE_SCHEMA, assistantFileSchema } from "./schema"

const conversationsService = service("assistantConversations")
const issuesService = service("issues")

type Owner = { userId: number, organizationId: number }

// the history shows the latest; older ones come with `offset`
export const MAX_CONVERSATIONS_PER_PAGE = 100

// what Alvy proposed to do on issues: create one, or change one
const TICKET_ACTIONS = [ASSISTANT_ACTION_TYPE.CREATE_ISSUE, ASSISTANT_ACTION_TYPE.UPDATE_ISSUE]

const isTicket = (action: Pick<AssistantActionSchema, "type">) => TICKET_ACTIONS.includes(action.type)

/** The issue an action is about: the one it created, or the one it changes (known from when it was proposed). */
const issueIdOf = ({ type, input, outcome }: AssistantActionSchema) => {
  if (outcome?.kind === "issue") {
    return outcome.issueId
  }
  return type === ASSISTANT_ACTION_TYPE.UPDATE_ISSUE && typeof input.issueId === "number" ? input.issueId : null
}

/** `%term%` for ILIKE, the term's own wildcards matched as written. */
const containing = (term: string) => `%${term.replace(/[\\%_]/g, character => `\\${character}`)}%`

/**
 * The person's saved conversations in the organization, the latest first, with what came of each: its
 * files and the issues Alvy proposed. `search` matches the title or a file's name, ignoring case.
 */
export const listConversations = async(owner: Owner, { search, offset = 0, id }: { search?: string, offset?: number, id?: number }) => {
  const term = search?.trim()
  const rows = await conversationsService.list({
    where: {
      ...owner,
      ...id === undefined ? {} : { id },
      ...term ? { OR: [{ title: { ilike: containing(term) } }, { exchanges: { files: { fileName: { ilike: containing(term) } } } }] } : {},
    },
    with: {
      exchanges: {
        columns: { id: true },
        with: { files: { columns: { fileName: true } }, actions: { columns: { type: true, status: true } } },
      },
    },
    orderBy: { updatedTimestamp: "desc", id: "desc" },
    limit: MAX_CONVERSATIONS_PER_PAGE,
    offset,
  })
  return rows.map(({ id: conversationId, title, updatedTimestamp, exchanges }) => {
    const tickets = exchanges.flatMap(({ actions }) => actions.filter(isTicket))
    return {
      id: conversationId,
      title,
      updatedAt: updatedTimestamp.toISOString(),
      fileNames: exchanges.flatMap(({ files }) => files.map(({ fileName }) => fileName)),
      ticketCount: tickets.length,
      toConfirmCount: tickets.filter(({ status }) => status === ASSISTANT_ACTION_STATUS.PROPOSED).length,
    }
  })
}

type FileRef = { id: number, fileName: string, mimeType: string }

/**
 * What Alvy proposed to do on issues in a conversation, in the order proposed, however it stands: issues
 * to create and changes to existing ones. The issue shows as it is now, when the person can still see
 * it; otherwise as it was when proposed.
 */
const ticketsOf = async(userId: number, actions: AssistantActionSchema[], files: FileRef[]) => {
  const proposed = actions.filter(isTicket)
  const issueIds = proposed.flatMap(action => issueIdOf(action) ?? [])
  const issues = issueIds.length > 0
    ? (await issuesService.list({ where: { id: { in: issueIds }, AND: [issueVisibleTo(userId)] }, with: ISSUE_WITH })).map(row => toListItem(row))
    : []
  return proposed.map(action => {
    const { id, type, status, preview, outcome, error, evidence } = action
    const issueId = issueIdOf(action)
    const issue = issues.find(({ id: visibleId }) => visibleId === issueId)
    const file = evidence && files.find(({ id: fileId }) => fileId === evidence.fileId)
    return {
      actionId: id,
      kind: type === ASSISTANT_ACTION_TYPE.CREATE_ISSUE ? "create" as const : "update" as const,
      status,
      issueId: issue?.id ?? null,
      key: issue?.key ?? (outcome?.kind === "issue" ? outcome.key : preview.key ?? null),
      title: issue?.title ?? preview.title ?? "",
      department: issue?.department.name ?? preview.department ?? "",
      priority: issue?.priority ?? preview.priority ?? null,
      // update: what it changes, as it was when proposed
      changes: preview.changes ?? [],
      error,
      evidence: evidence && file ? { ...evidence, fileName: file.fileName, mimeType: file.mimeType } : null,
    }
  })
}

/** A saved conversation with its questions (their files and actions) and the issues Alvy proposed in it; null if it isn't the person's. */
export const getConversation = async(owner: Owner, conversationId: number) => {
  const [row] = await conversationsService.list({
    where: { id: conversationId, ...owner },
    with: {
      exchanges: {
        orderBy: { id: "asc" },
        with: { files: { columns: ASSISTANT_FILE_COLUMNS, orderBy: { id: "asc" } }, actions: { orderBy: { id: "asc" } } },
      },
    },
    limit: 1,
  })
  if (!row) {
    return null
  }
  const { id, title, creationTimestamp, updatedTimestamp, exchanges } = row
  const files = exchanges.flatMap(exchange => exchange.files)
  return {
    id,
    title,
    createdAt: creationTimestamp.toISOString(),
    updatedAt: updatedTimestamp.toISOString(),
    exchanges: exchanges.map(exchange => ({
      id: exchange.id,
      question: exchange.question,
      status: exchange.status,
      answer: exchange.answer,
      links: exchange.links,
      sources: exchange.sources,
      files: exchange.files,
      actions: exchange.actions.map(toActionView),
      askedAt: exchange.creationTimestamp.toISOString(),
    })),
    tickets: await ticketsOf(owner.userId, exchanges.flatMap(exchange => exchange.actions), files),
  }
}

const nullable = (type: string) => ({ type: [type, "null"] })

export const assistantConversationListItemSchema = {
  $id: "assistantConversationListItemSchema",
  type: "object",
  properties: {
    id: { type: "number" },
    title: { type: "string" },
    updatedAt: { type: "string", format: "date-time" },
    fileNames: { type: "array", items: { type: "string" } },
    ticketCount: { type: "number" },
    toConfirmCount: { type: "number" },
  },
  required: ["id", "title", "updatedAt", "fileNames", "ticketCount", "toConfirmCount"],
} as const

const ticketSchema = {
  type: "object",
  properties: {
    actionId: { type: "number" },
    // create an issue, or change an existing one
    kind: { type: "string", enum: ["create", "update"] },
    status: { type: "string", enum: Object.values(ASSISTANT_ACTION_STATUS) },
    // once created and still visible to the person
    issueId: nullable("number"),
    key: nullable("string"),
    title: { type: "string" },
    department: { type: "string" },
    priority: nullable("string"),
    // update: each property it changes, names not ids
    changes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          field: { type: "string", enum: ["status", "priority", "assignee", "due", "labels"] },
          from: nullable("string"),
          to: nullable("string"),
        },
        required: ["field", "from", "to"],
      },
    },
    // FAILED: why
    error: nullable("string"),
    evidence: {
      anyOf: [
        {
          type: "object",
          properties: {
            fileId: { type: "number" },
            fileName: { type: "string" },
            mimeType: { type: "string" },
            at: nullable("number"),
            quote: nullable("string"),
          },
          required: ["fileId", "fileName", "mimeType", "at", "quote"],
        },
        { type: "null" },
      ],
    },
  },
  required: ["actionId", "kind", "status", "issueId", "key", "title", "department", "priority", "changes", "error", "evidence"],
} as const

export const assistantConversationSchema = {
  $id: "assistantConversationSchema",
  type: "object",
  properties: {
    id: { type: "number" },
    title: { type: "string" },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
    exchanges: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "number" },
          question: { type: "string" },
          status: { type: "string", enum: ["ANSWERING", "ANSWERED", "FAILED"] },
          answer: nullable("string"),
          // as `askAssistant` answers them
          links: {
            type: "array",
            items: { type: "object", properties: { key: { type: "string" }, issueId: { type: "number" } }, required: ["key", "issueId"] },
          },
          sources: { type: "array", items: KNOWLEDGE_SOURCE_SCHEMA },
          files: { type: "array", items: assistantFileSchema },
          actions: { type: "array", items: assistantActionSchema },
          askedAt: { type: "string", format: "date-time" },
        },
        required: ["id", "question", "status", "answer", "links", "sources", "files", "actions", "askedAt"],
      },
    },
    // what Alvy proposed to do on issues (create, change), however it stands
    tickets: { type: "array", items: ticketSchema },
  },
  required: ["id", "title", "createdAt", "updatedAt", "exchanges", "tickets"],
} as const
