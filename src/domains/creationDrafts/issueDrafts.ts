import { randomUUID } from "crypto"
import { and, eq } from "drizzle-orm"
import { creationDraftFilesBucket } from "./files"
import { attachmentsBucket } from "$domains/issues/conversation"
import { listTypeFields } from "$domains/issues/fields"
import { listDepartmentIssueLabels } from "$domains/issues/listDepartmentIssueLabels"
import { creationDraftsTable } from "$schemas"
import type { CreationDraftSchema } from "$schemas/CreationDraftsTable"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { ASSISTANT_FILE_STATUS } from "$types/assistant"
import { CREATION_DRAFT_KIND, CREATION_DRAFT_STATUS, type IssueProposal } from "$types/creationDrafts"
import { CUSTOM_FIELD_KIND, ISSUE_ATTACHMENT_STATUS, ISSUE_PRIORITY } from "$types/issues"
import { ISSUE_SOURCE_STATUS } from "$types/issueSources"
import { TRANSCRIPTION_STATUS } from "$types/transcriptions"
import { fail, ok } from "$utils/actionResult"
import { db } from "$utils/drizzle/transaction"
import { MAX_MODEL_TEXT_LENGTH, UnreadableFileError, readFileForModel } from "$utils/fileForModel"
import { generateJson } from "$utils/llm"
import service from "$utils/service"
import { isRecording } from "$utils/transcription"
import { AI_PROMPT_KEY } from "$types/aiPrompts"
import { promptFor } from "$utils/prompts"

const creationDraftsService = service("creationDrafts")
const creationDraftFilesService = service("creationDraftFiles")
const issueTypesService = service("issueTypes")
const organizationUsersService = service("organizationUsers")
const issueAttachmentsService = service("issueAttachments")
const transcriptionsService = service("transcriptions")
const issueSourcesService = service("issueSources")

const MAX_PROPOSED_LABELS = 5
const MAX_PROPOSED_CHECKLIST_ITEMS = 20

export const EMPTY_ISSUE_PROPOSAL: IssueProposal = {
  title: null,
  description: "",
  priority: null,
  due: null,
  labels: [],
  requesterName: null,
  assigneeId: null,
  fields: [],
  checklist: [],
}

const nullable = (type: string) => ({ type: [type, "null"] })

/** What the model answers: every property present, `null` (or empty) where the file says nothing. */
type ModelProposal = Omit<IssueProposal, "fields" | "checklist"> & {
  fields: { fieldId: number, value: string | null }[]
  checklist: NonNullable<IssueProposal["checklist"]>
}

const MODEL_SCHEMA = {
  type: "object",
  properties: {
    title: nullable("string"),
    description: { type: "string" },
    // anyOf, not an enum with null: the API refuses an enum value that doesn't match every declared type
    priority: { anyOf: [{ type: "string", enum: Object.values(ISSUE_PRIORITY) }, { type: "null" }] },
    due: nullable("string"),
    labels: { type: "array", items: { type: "string" } },
    requesterName: nullable("string"),
    assigneeId: nullable("integer"),
    fields: {
      type: "array",
      items: {
        type: "object",
        properties: { fieldId: { type: "integer" }, value: nullable("string") },
        required: ["fieldId", "value"],
        additionalProperties: false,
      },
    },
    checklist: {
      type: "array",
      items: {
        type: "object",
        properties: { text: { type: "string" }, assigneeId: nullable("integer"), due: nullable("string") },
        required: ["text", "assigneeId", "due"],
        additionalProperties: false,
      },
    },
  },
  required: ["title", "description", "priority", "due", "labels", "requesterName", "assigneeId", "fields", "checklist"],
  additionalProperties: false,
}

/** The system prompt of an issue read from a file, in the code: the default the staff can replace (see `promptFor`). */
export const ISSUE_FROM_FILE_SYSTEM_PROMPT = `You help a support team open a new issue from a file: a call transcript, an email, a document, a screenshot or a photo.
Read the file and fill in the issue's fields with what it says. Fill in only what the file supports; leave the rest null or empty — a wrong value costs more than an empty one.

- "title": a short summary of the problem or request, under 100 characters.
- "description": what the file says that the team needs to act on (Markdown), "" if it says nothing useful.
- "priority": only with a clear reason in the file (an outage, a deadline, an angry customer); else null.
- "due": a date the file asks for, as YYYY-MM-DD; else null.
- "labels": up to ${MAX_PROPOSED_LABELS} short labels, preferring the department's existing ones.
- "requesterName": who is asking (a customer's or a colleague's name), only when the issue type has a requester; else null.
- "assigneeId": only if the file says who should take it, from "People".
- "fields": values for the fields listed under "Fields"; for a select field the value is one of its options (several separated by ", " for a multi-select); dates as YYYY-MM-DD.
- "checklist": the concrete steps or follow-ups the file asks for (e.g. "Call the customer back", "Send the corrected invoice"), up to ${MAX_PROPOSED_CHECKLIST_ITEMS}, each a short imperative;
  "assigneeId" only if the file says who does it, from "People", and "due" (YYYY-MM-DD) only if it gives a date; [] when it asks for none.

Use only the ids listed in the prompt. Write in the language of the file.`

const isDate = (value: string | null): value is string => value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value)

/** The draft's one file, once uploaded; `undefined` before that. */
const draftFile = async(draftId: number) => {
  const [file] = await creationDraftFilesService.list({
    where: { draftId, status: { ne: ASSISTANT_FILE_STATUS.PENDING } },
    orderBy: { id: "asc" },
    limit: 1,
  })
  return file
}

/**
 * What the language model reads in an issue draft's file for an issue of `typeId`, checked against what the
 * department and the type can take, not saved (`analyzeIssueDraftFile` saves it). 409 while the file isn't uploaded or
 * still being transcribed; 400 for a file it can't read. Throws `LlmUnavailableError` when the model doesn't answer (worth retrying).
 */
export const proposeIssueFromDraftFile = async({ draft, typeId }: { draft: CreationDraftSchema, typeId: number }) => {
  if (draft.kind !== CREATION_DRAFT_KIND.ISSUE || !draft.departmentId) {
    return fail(404, `Draft ${draft.id} not found`)
  }
  const departmentId = draft.departmentId
  const [type] = await issueTypesService.list({ where: { id: typeId, departmentId }, limit: 1 })
  if (!type || type.archived) {
    return fail(400, `Issue type ${typeId} can't be used in this department`)
  }
  const file = await draftFile(draft.id)
  if (!file || file.status === ASSISTANT_FILE_STATUS.TRANSCRIBING) {
    return fail(409, "The file isn't ready yet")
  }
  if (file.status === ASSISTANT_FILE_STATUS.FAILED) {
    return fail(400, "The recording couldn't be transcribed")
  }

  let read: Awaited<ReturnType<typeof readFileForModel>>
  try {
    read = await readFileForModel(file, creationDraftFilesBucket.bucket)
  } catch (error) {
    if (error instanceof UnreadableFileError) {
      return fail(400, `The file can't be read: ${error.message}`)
    }
    throw error
  }
  if ("placeholder" in read) {
    // a mock transcript: nothing real to read
    return ok(EMPTY_ISSUE_PROPOSAL)
  }

  const [fields, memberships, labels] = await Promise.all([
    listTypeFields(typeId),
    organizationUsersService.list({
      where: { blocked: false, departmentUsers: { departmentId } },
      columns: {},
      with: { user: { columns: { id: true, name: true } } },
    }),
    listDepartmentIssueLabels({ departmentId }),
  ])
  const people = memberships.flatMap(({ user }) => (user ? [user] : []))
  const prompt = [
    `# The issue type: ${type.name}${type.hasRequester ? " (has a requester)" : " (no requester: requesterName stays null)"}`,
    `Today: ${new Date().toISOString().slice(0, 10)}`,
    `## People\n${people.map(person => `- ${person.id}: ${person.name}`).join("\n") || "(none)"}`,
    `## Fields\n${fields.map(({ field }) => {
      const options = field.options.filter(option => !option.archived)
      const choices = options.length > 0 ? `, options: ${options.map(option => option.name).join(" | ")}` : ""
      return `- ${field.id}: ${field.name} (${field.kind}${choices})`
    }).join("\n") || "(none)"}`,
    `## The department's labels\n${labels.join(", ") || "(none yet)"}`,
    "text" in read
      ? `# The file: ${file.fileName}\n\n${read.text.slice(0, MAX_MODEL_TEXT_LENGTH)}`
      : `# The file: ${file.fileName}\n\nThe image above.`,
  ].join("\n\n")

  const answer = await generateJson<ModelProposal>({
    system: await promptFor(AI_PROMPT_KEY.ISSUE_FROM_FILE, draft.organizationId, ISSUE_FROM_FILE_SYSTEM_PROMPT),
    prompt,
    images: "image" in read ? [read.image] : [],
    usage: { organizationId: draft.organizationId, userId: draft.creatorId, operation: AI_USAGE_OPERATION.CREATION_DRAFT },
  }, MODEL_SCHEMA)

  // the model's answer is a proposal: anything the department or the type can't take is dropped
  const personIds = new Set(people.map(person => person.id))
  const proposedFields = answer.fields.flatMap(({ fieldId, value }): IssueProposal["fields"] => {
    const typeField = fields.find(({ field }) => field.id === fieldId)
    const text = value?.trim()
    if (!typeField || !text) {
      return []
    }
    const { field } = typeField
    if (field.kind === CUSTOM_FIELD_KIND.DATE) {
      return isDate(text) ? [{ fieldId, value: text, optionIds: [] }] : []
    }
    if (field.kind === CUSTOM_FIELD_KIND.TEXT) {
      return [{ fieldId, value: text, optionIds: [] }]
    }
    const names = text.split(/\s*[,|]\s*/).map(name => name.toLowerCase())
    const picked = field.options.filter(option => !option.archived && names.includes(option.name.toLowerCase()))
    if (picked.length === 0 || (field.kind === CUSTOM_FIELD_KIND.SINGLE_SELECT && picked.length > 1)) {
      return []
    }
    return [{ fieldId, value: null, optionIds: picked.map(option => option.id) }]
  })
  const proposal: IssueProposal = {
    title: answer.title?.trim().slice(0, 255) || null,
    description: answer.description.trim().slice(0, 20000),
    priority: answer.priority && Object.values(ISSUE_PRIORITY).includes(answer.priority) ? answer.priority : null,
    due: isDate(answer.due) ? answer.due : null,
    labels: [...new Set(answer.labels.map(label => label.trim().slice(0, 50)).filter(Boolean))].slice(0, MAX_PROPOSED_LABELS),
    requesterName: type.hasRequester ? answer.requesterName?.trim().slice(0, 255) || null : null,
    assigneeId: answer.assigneeId !== null && personIds.has(answer.assigneeId) ? answer.assigneeId : null,
    fields: proposedFields,
    checklist: answer.checklist.flatMap(item => {
      const text = item.text.trim().slice(0, 1000)
      return text
        ? [{ text, assigneeId: item.assigneeId !== null && personIds.has(item.assigneeId) ? item.assigneeId : null, due: isDate(item.due) ? item.due : null }]
        : []
    }).slice(0, MAX_PROPOSED_CHECKLIST_ITEMS),
  }
  return ok(proposal)
}

/** The proposal of `proposeIssueFromDraftFile`, saved as the draft's. */
export const analyzeIssueDraftFile = async(input: { draft: CreationDraftSchema, typeId: number }) => {
  const proposed = await proposeIssueFromDraftFile(input)
  if (proposed.error) {
    return proposed
  }
  await creationDraftsService.update(input.draft.id, { proposal: proposed.data })
  return proposed
}

/**
 * An OPEN issue draft of `actorId` in `departmentId`, with its file uploaded: what `createIssue` takes as
 * `draftId`. 404 for anyone else's, another department's or another kind; 409 once confirmed.
 */
export const findIssueDraftToConfirm = async({ draftId, actorId, departmentId }: { draftId: number, actorId: number, departmentId: number }) => {
  const draft = await creationDraftsService.get(draftId)
  if (!draft || draft.kind !== CREATION_DRAFT_KIND.ISSUE || draft.creatorId !== actorId || draft.departmentId !== departmentId) {
    return fail(404, `Draft ${draftId} not found`)
  }
  if (draft.status !== CREATION_DRAFT_STATUS.OPEN) {
    return fail(409, "The draft was already confirmed")
  }
  if (!await draftFile(draftId)) {
    return fail(400, "The draft's file hasn't been uploaded")
  }
  return ok(draft)
}

/** Marks an OPEN issue draft CONFIRMED; `false` when it already was. Call it inside the transaction creating the issue. */
export const confirmIssueDraft = async(draftId: number) => {
  const [confirmed] = await db().update(creationDraftsTable)
    .set({ status: CREATION_DRAFT_STATUS.CONFIRMED })
    .where(and(eq(creationDraftsTable.id, draftId), eq(creationDraftsTable.status, CREATION_DRAFT_STATUS.OPEN)))
    .returning({ id: creationDraftsTable.id })
  return confirmed !== undefined
}

/**
 * Once the issue exists: the confirmed draft's file is copied to the issue's attachments and becomes its first
 * source, already PROCESSED and without a review: the model read it once to fill in the form (checklist included),
 * so it isn't read again. A recording already transcribed keeps its transcription (moved off the draft).
 * The draft's copy is deleted after. Resolves to `false` when the file couldn't be copied (logged): the issue
 * stays, without its source.
 */
export const draftFileToIssueSource = async({ draftId, issueId, uploaderId }: { draftId: number, issueId: number, uploaderId: number }) => {
  const file = await draftFile(draftId)
  if (!file) {
    return false
  }
  const s3Key = attachmentsBucket.key(issueId, randomUUID())
  try {
    await attachmentsBucket.bucket.copyFrom(creationDraftFilesBucket.bucket, file.s3Key, s3Key)
  } catch (error) {
    console.error(`Draft file ${file.id} not copied to issue ${issueId}`, error)
    return false
  }

  const transcription = isRecording(file) && file.transcriptionId ? await transcriptionsService.get(file.transcriptionId) : null
  const transcribed = transcription?.status === TRANSCRIPTION_STATUS.DONE ? transcription : null
  const attachment = await issueAttachmentsService.insert({
    issueId,
    uploaderId,
    s3Key,
    fileName: file.fileName,
    mimeType: file.mimeType,
    size: file.size,
    durationSeconds: file.durationSeconds,
    transcriptionId: transcribed?.id ?? null,
    status: ISSUE_ATTACHMENT_STATUS.READY,
  })
  if (transcribed) {
    // off the draft: deleting the draft would delete it with itself
    await transcriptionsService.update(transcribed.id, { creationDraftId: null })
  }
  // no review: what the model read in it is already in the issue, as the person confirmed it
  await issueSourcesService.insert({
    issueId,
    attachmentId: attachment.id,
    uploaderId,
    status: ISSUE_SOURCE_STATUS.PROCESSED,
    processedById: uploaderId,
    processedTimestamp: new Date(),
  })

  await creationDraftFilesBucket.bucket.deleteObject(file.s3Key).catch((error: unknown) => {
    console.error(`Draft file ${file.s3Key} not deleted`, error)
  })
  return true
}
