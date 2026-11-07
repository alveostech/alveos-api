import { attachmentsBucket } from "./conversation"
import { getIssueEditOptions } from "./getIssueEditOptions"
import { issueBrief } from "./issueBrief"
import type { IssueSourceSchema } from "$schemas/IssueSourcesTable"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { CUSTOM_FIELD_KIND, ISSUE_PRIORITY, ISSUE_STATUS_KIND } from "$types/issues"
import { ISSUE_SOURCE_FAILURE, type SourceChange, type SourceReview } from "$types/issueSources"
import { TRANSCRIPTION_PROVIDER, TRANSCRIPTION_STATUS } from "$types/transcriptions"
import { PermanentIndexError, fileText, normalizeText } from "$utils/knowledgeIndex/extractText"
import { type LlmImage, generateJson } from "$utils/llm"
import service from "$utils/service"
import { isRecording } from "$utils/transcription"
import { formatTimestamp, transcriptText } from "$utils/transcription/speakers"

const issueAttachmentsService = service("issueAttachments")
const transcriptionsService = service("transcriptions")

// ~40k tokens: enough for a long call transcript or a few dozen pages
const MAX_SOURCE_LENGTH = 160_000

/** What a source can be: the documents the knowledge base reads, as text, and screenshots or photos, as images. */
export const SOURCE_DOCUMENT_MIME_TYPES = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain", "text/markdown"]
export const SOURCE_IMAGE_MIME_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"]
// the model refuses larger images
export const MAX_SOURCE_IMAGE_SIZE = 5 * 1024 * 1024

export const CHANGE_KINDS = ["note", "field", "checklistItem", "status", "assignee", "priority", "newIssue"] as const

/** What the model answers: every property present, `null` where the kind doesn't use it. */
type ModelChange = {
  kind: SourceChange["kind"]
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
          // anyOf, not an enum with null: the API refuses an enum value that doesn't match every declared type
          priority: { anyOf: [{ type: "string", enum: Object.values(ISSUE_PRIORITY) }, { type: "null" }] },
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

const SYSTEM_PROMPT = `You help a support team process evidence attached to an issue: call transcripts, emails, documents, screenshots and photos.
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
"summary" is 2-4 sentences on what the source says; "highlights" are up to 5 short verbatim quotes from it that back the changes (for an image, what it shows).`

/** A change before it's numbered: `Omit` applied to each kind of the union, so the kinds stay apart. */
type UnnumberedChange = SourceChange extends infer Change ? Change extends SourceChange ? Omit<Change, "id"> : never : never

/** Why a source's review can't be made, for good: retrying won't help. */
export class UnreadableSourceError extends Error {}

/** What a review of a recording says while its transcript is only placeholder lines (mock): nothing to propose. */
const PLACEHOLDER_REVIEW: SourceReview = {
  summary: "Example transcript: real transcription isn't available yet, so this recording wasn't reviewed.",
  highlights: [],
  changes: [],
}

type SourceFile = { s3Key: string, mimeType: string, fileName: string, durationSeconds: number | null, transcriptionId: number | null }

/**
 * The source's file as the model reads it: its text, the image itself, or a recording's transcript
 * (never downloaded); `placeholder` for a mock transcript, which isn't sent to the model.
 */
const readSource = async(attachment: SourceFile): Promise<{ text: string } | { image: LlmImage } | { placeholder: true }> => {
  if (isRecording(attachment)) {
    const transcription = attachment.transcriptionId ? await transcriptionsService.get(attachment.transcriptionId) : null
    if (transcription?.status !== TRANSCRIPTION_STATUS.DONE) {
      throw new UnreadableSourceError("The recording hasn't been transcribed")
    }
    if (transcription.provider === TRANSCRIPTION_PROVIDER.MOCK) {
      return { placeholder: true }
    }
    const text = transcriptText(transcription)
    if (!text) {
      throw new UnreadableSourceError("Nothing is said in the recording")
    }
    return { text: `(a recording, ${formatTimestamp(attachment.durationSeconds ?? 0)} long: a line per \`[mm:ss] Speaker: text\`)\n\n${text}` }
  }
  const object = await attachmentsBucket.bucket.getObject(attachment.s3Key)
  const bytes = await object.Body?.transformToByteArray()
  if (!bytes || bytes.length === 0) {
    throw new UnreadableSourceError("The file is empty")
  }
  if (SOURCE_IMAGE_MIME_TYPES.includes(attachment.mimeType)) {
    if (bytes.length > MAX_SOURCE_IMAGE_SIZE) {
      throw new UnreadableSourceError("The image is too large")
    }
    return { image: { mediaType: attachment.mimeType as LlmImage["mediaType"], data: Buffer.from(bytes).toString("base64") } }
  }
  let text: string
  try {
    text = normalizeText(await fileText(bytes, attachment.mimeType))
  } catch (error) {
    throw error instanceof PermanentIndexError ? new UnreadableSourceError(error.message) : error
  }
  if (!text) {
    throw new UnreadableSourceError("The file has no text")
  }
  return { text }
}

/**
 * What the language model makes of a source: a summary, quotes and the changes it proposes, checked
 * against what the issue can take now. Throws `UnreadableSourceError` for a file it can never read and
 * `LlmUnavailableError` when the model doesn't answer (worth retrying); `null` when the issue is gone.
 */
export const reviewSource = async(source: Pick<IssueSourceSchema, "issueId" | "attachmentId" | "uploaderId">, departmentId: number): Promise<SourceReview | null> => {
  const { issueId } = source
  const [brief, options, attachment] = await Promise.all([
    issueBrief({ departmentId, issueId }),
    getIssueEditOptions({ departmentId, issueId }),
    issueAttachmentsService.get(source.attachmentId),
  ])
  if (!brief || options.error || !attachment) {
    return null
  }
  const read = await readSource(attachment)
  if ("placeholder" in read) {
    return PLACEHOLDER_REVIEW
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
    "text" in read
      ? `# The source: ${attachment.fileName}\n\n${read.text.slice(0, MAX_SOURCE_LENGTH)}`
      : `# The source: ${attachment.fileName}\n\nThe image above.`,
  ].join("\n\n")

  const review = await generateJson<ModelReview>({
    system: SYSTEM_PROMPT,
    prompt,
    images: "image" in read ? [read.image] : [],
    usage: { organizationId: issue.department.organizationId, userId: source.uploaderId, operation: AI_USAGE_OPERATION.SOURCE_REVIEW },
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

  const changes = review.changes.flatMap((change): UnnumberedChange[] => {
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
            reminder: false,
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

  return {
    summary: review.summary,
    highlights: review.highlights.slice(0, 5),
    changes: changes.map((change, index) => ({ id: index + 1, ...change }) as SourceChange),
  }
}

/** Why a failed review failed, for the app: a file it can't read, the model off, or anything else. */
export const failureOf = (error: unknown) =>
  error instanceof UnreadableSourceError ? ISSUE_SOURCE_FAILURE.UNSUPPORTED : ISSUE_SOURCE_FAILURE.FAILED
