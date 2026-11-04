import { attachmentsBucket } from "./conversation"
import { getIssueEditOptions } from "./getIssueEditOptions"
import { issueBrief } from "./issueBrief"
import { issueHandlerSchema } from "./issues"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { CUSTOM_FIELD_KIND, ISSUE_ATTACHMENT_STATUS, ISSUE_PRIORITY, ISSUE_STATUS_KIND } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { PermanentIndexError, fileText, normalizeText } from "$utils/knowledgeIndex/extractText"
import { LlmUnavailableError, generateJson } from "$utils/llm"
import service from "$utils/service"

const issueAttachmentsService = service("issueAttachments")

// ~40k tokens: enough for a long call transcript or a few dozen pages
const MAX_SOURCE_LENGTH = 160_000

const CHANGE_KINDS = ["note", "field", "checklistItem", "status", "assignee", "priority", "newIssue"] as const
type ChangeKind = typeof CHANGE_KINDS[number]

/** What the model answers: every property present, `null` where the kind doesn't use it. */
type ModelChange = {
  kind: ChangeKind
  body: string | null
  fieldId: number | null
  value: string | null
  text: string | null
  assigneeId: number | null
  due: string | null
  statusId: number | null
  priority: ISSUE_PRIORITY | null
  title: string | null
}
type ModelReview = { summary: string, highlights: string[], changes: ModelChange[] }

/** A proposed change once checked; the frontend resolves ids to names with the issue's edit options. */
type ProposedChange =
  | { kind: "note", body: string }
  | { kind: "field", fieldId: number, name: string, from: string | null, value: string, optionIds: number[] }
  | { kind: "checklistItem", text: string, assigneeId: number | null, due: string | null }
  | { kind: "status", statusId: number }
  | { kind: "assignee", assigneeId: number }
  | { kind: "priority", priority: ISSUE_PRIORITY }
  | { kind: "newIssue", title: string }

const nullable = (type: string) => ({ type: [type, "null"] })

const MODEL_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    highlights: { type: "array", items: { type: "string" } },
    changes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          kind: { type: "string", enum: CHANGE_KINDS },
          body: nullable("string"),
          fieldId: nullable("integer"),
          value: nullable("string"),
          text: nullable("string"),
          assigneeId: nullable("integer"),
          due: nullable("string"),
          statusId: nullable("integer"),
          priority: { type: ["string", "null"], enum: [...Object.values(ISSUE_PRIORITY), null] },
          title: nullable("string"),
        },
        required: ["kind", "body", "fieldId", "value", "text", "assigneeId", "due", "statusId", "priority", "title"],
        additionalProperties: false,
      },
    },
  },
  required: ["summary", "highlights", "changes"],
  additionalProperties: false,
}

const SYSTEM_PROMPT = `You help a support team process evidence attached to an issue: call transcripts, emails, documents.
Read the source and propose the changes it justifies on the issue. Propose only what the source supports; fewer good changes beat many weak ones.

Change kinds and the properties each one uses (set every other property to null):
- "note": an internal note for the team (body, Markdown). Always propose exactly one, first: what the source says that matters for the issue.
- "field": set an empty or outdated custom field (fieldId, value). Only fields listed under "Fields you can set"; for a select field the value must be one of its options; dates as YYYY-MM-DD.
- "checklistItem": a concrete follow-up task someone promised or needs to do (text, assigneeId or null, due as YYYY-MM-DD or null).
- "status": move the issue to another status (statusId). Never to the current one; Done statuses aren't offered.
- "assignee": hand the issue to someone (assigneeId), only if the source says who should take it.
- "priority": change the priority (priority), only with a clear reason in the source.
- "newIssue": a separate problem the source reveals that deserves its own issue (title).

Use only the ids listed in the prompt. Write in the language of the issue's conversation (or of the source when the issue has none).
"summary" is 2-4 sentences on what the source says; "highlights" are up to 5 short verbatim quotes from it that back the changes.`

type ReviewIssueSourceInput = { userId: number, departmentId: number, issueId: number, attachmentId: number }

/** The changes a language model proposes from an attachment of the issue, checked against what the issue can take. */
export const reviewIssueSource = async({ userId, departmentId, issueId, attachmentId }: ReviewIssueSourceInput) => {
  const [brief, options, [attachment]] = await Promise.all([
    issueBrief({ departmentId, issueId }),
    getIssueEditOptions({ departmentId, issueId }),
    issueAttachmentsService.list({ where: { id: attachmentId, issueId, status: ISSUE_ATTACHMENT_STATUS.READY }, limit: 1 }),
  ])
  if (!brief || options.error) {
    return fail(404, `Issue ${issueId} not found`)
  }
  if (!attachment) {
    return fail(404, `Attachment ${attachmentId} not found`)
  }

  const object = await attachmentsBucket.bucket.getObject(attachment.s3Key)
  if (!object.Body) {
    return fail(400, "The file is empty")
  }
  let sourceText: string
  try {
    sourceText = normalizeText(await fileText(await object.Body.transformToByteArray(), attachment.mimeType))
  } catch (error) {
    if (error instanceof PermanentIndexError) {
      return fail(400, error.message)
    }
    throw error
  }
  if (!sourceText) {
    return fail(400, "The file has no text")
  }

  const { issue, fields } = brief
  const statuses = options.data.statuses.filter(status => status.kind !== ISSUE_STATUS_KIND.DONE && status.id !== issue.status.id)
  const settableFields = fields.filter(field => !field.archived)
  const prompt = [
    brief.text,
    "# What the changes can use",
    `Today: ${new Date().toISOString().slice(0, 10)}`,
    `## Statuses\n${statuses.map(status => `- ${status.id}: ${status.name} (${status.kind})`).join("\n") || "(none)"}`,
    `## People\n${options.data.people.map(person => `- ${person.id}: ${person.name}`).join("\n")}`,
    `## Fields you can set\n${settableFields.map(field => {
      const choices = field.options.length > 0 ? `, options: ${field.options.map(option => option.name).join(" | ")}` : ""
      return `- ${field.id}: ${field.name} (${field.kind}${choices}), now: ${field.value ?? "empty"}`
    }).join("\n") || "(none)"}`,
    `# The source: ${attachment.fileName}\n\n${sourceText.slice(0, MAX_SOURCE_LENGTH)}`,
  ].join("\n\n")

  const review = await generateJson<ModelReview>({
    system: SYSTEM_PROMPT,
    prompt,
    usage: { organizationId: issue.department.organizationId, userId, operation: AI_USAGE_OPERATION.SOURCE_REVIEW },
  }, MODEL_SCHEMA)

  // the model's answer is a proposal: anything pointing to an id or value the issue can't take is dropped
  const statusIds = new Set(statuses.map(status => status.id))
  const personIds = new Set(options.data.people.map(person => person.id))
  const isDate = (value: string | null) => value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value)
  const fieldValue = (change: ModelChange) => {
    const field = settableFields.find(({ id }) => id === change.fieldId)
    const value = change.value?.trim()
    if (!field || !value) {
      return null
    }
    if (field.kind === CUSTOM_FIELD_KIND.DATE) {
      return isDate(value) ? { field, value, optionIds: [] } : null
    }
    if (field.kind === CUSTOM_FIELD_KIND.TEXT) {
      return { field, value, optionIds: [] }
    }
    const names = value.split(/\s*[,|]\s*/)
    const picked = field.options.filter(option => names.some(name => name.toLowerCase() === option.name.toLowerCase()))
    if (picked.length === 0 || (field.kind === CUSTOM_FIELD_KIND.SINGLE_SELECT && picked.length > 1)) {
      return null
    }
    return { field, value: picked.map(option => option.name).join(", "), optionIds: picked.map(option => option.id) }
  }

  const changes = review.changes.flatMap((change): ProposedChange[] => {
    switch (change.kind) {
      case "note":
        return change.body?.trim() ? [{ kind: change.kind, body: change.body.trim() }] : []
      case "field": {
        const set = fieldValue(change)
        return set && set.value !== set.field.value
          ? [{ kind: change.kind, fieldId: set.field.id, name: set.field.name, from: set.field.value, value: set.value, optionIds: set.optionIds }]
          : []
      }
      case "checklistItem":
        return change.text?.trim()
          ? [{
            kind: change.kind,
            text: change.text.trim().slice(0, 500),
            assigneeId: change.assigneeId !== null && personIds.has(change.assigneeId) ? change.assigneeId : null,
            due: isDate(change.due) ? change.due : null,
          }]
          : []
      case "status":
        return change.statusId !== null && statusIds.has(change.statusId) ? [{ kind: change.kind, statusId: change.statusId }] : []
      case "assignee":
        return change.assigneeId !== null && personIds.has(change.assigneeId) && change.assigneeId !== issue.assignee?.id
          ? [{ kind: change.kind, assigneeId: change.assigneeId }]
          : []
      case "priority":
        return change.priority && change.priority !== issue.priority ? [{ kind: change.kind, priority: change.priority }] : []
      case "newIssue":
        return change.title?.trim() ? [{ kind: change.kind, title: change.title.trim().slice(0, 255) }] : []
    }
  })

  return ok({
    summary: review.summary,
    highlights: review.highlights.slice(0, 5),
    changes: changes.map((change, index) => ({ id: index + 1, ...change })),
  })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/sources/review",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.PROJECT_ISSUE) },
    schema: {
      tags: ["issues"],
      operationId: "reviewIssueSource",
      summary: "Read an attachment of the issue with the language model and propose the changes it justifies",
      description: "Nothing is changed: the caller applies the changes it accepts with the usual routes. PDF, Word, text and Markdown files.",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
          attachmentId: { type: "number" },
        },
        required: ["handler", "issueId", "attachmentId"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            summary: { type: "string" },
            highlights: { type: "array", items: { type: "string" } },
            changes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "number" },
                  kind: { type: "string", enum: CHANGE_KINDS },
                  body: { type: "string" },
                  fieldId: { type: "number" },
                  name: { type: "string" },
                  from: { type: ["string", "null"] },
                  value: { type: "string" },
                  optionIds: { type: "array", items: { type: "number" } },
                  text: { type: "string" },
                  assigneeId: { type: ["number", "null"] },
                  due: { type: ["string", "null"] },
                  statusId: { type: "number" },
                  priority: { type: "string", enum: Object.values(ISSUE_PRIORITY) },
                  title: { type: "string" },
                },
                required: ["id", "kind"],
              },
            },
          },
          required: ["summary", "highlights", "changes"],
        },
        400: messageSchema,
        404: messageSchema,
        503: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, issueId, attachmentId } = req.body
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(handler)
      if (!departmentId) {
        return reply.status(404).send({ message: `Issue ${issueId} not found` })
      }
      let result: Awaited<ReturnType<typeof reviewIssueSource>>
      try {
        result = await reviewIssueSource({ userId: req.user?.id ?? 0, departmentId, issueId, attachmentId })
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
