import { CHANGE_KINDS } from "./sources"
import { TRANSCRIPT_SPEAKER_SCHEMA } from "$domains/transcriptions/schema"
import { ISSUE_PRIORITY } from "$types/issues"
import { TRANSCRIPTION_PROVIDER, TRANSCRIPTION_STATUS } from "$types/transcriptions"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"
import { speakerName } from "$utils/transcription/speakers"

const issueSourcesService = service("issueSources")

/** Who works an issue's sources: those who can change the issue (choice (a): not only the uploader). */
export const SOURCE_SECURITY = requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.PROJECT_ISSUE)

const PERSON = { columns: { id: true, name: true } } as const

export const SOURCE_WITH = {
  attachment: {
    columns: { fileName: true, mimeType: true, size: true, durationSeconds: true },
    with: { transcription: { columns: { status: true, provider: true, language: true, lines: true, speakers: true } } },
  },
  uploader: PERSON,
  processedBy: PERSON,
} as const

type SourceRow = Awaited<ReturnType<typeof issueSourcesService.list<{ with: typeof SOURCE_WITH }>>>[number]

/** A recording's transcript as the app shows it, once transcribed: each line with the name its speaker goes by. */
const transcriptView = (transcription: SourceRow["attachment"]["transcription"]) => {
  if (transcription?.status !== TRANSCRIPTION_STATUS.DONE) {
    return null
  }
  const speakers = transcription.speakers ?? []
  return {
    provider: transcription.provider,
    language: transcription.language,
    speakers,
    lines: (transcription.lines ?? []).map(line => ({ ...line, speakerName: speakerName(speakers, line.speaker) })),
  }
}

/** A source as the app shows it: its file, where it stands, its review and what it applied; a recording's transcript. */
export const toSourceView = ({ attachment, uploader, processedBy, attachmentId, uploaderId: _uploaderId, processedById: _processedById, ...source }: SourceRow) => ({
  ...source,
  attachmentId,
  fileName: attachment.fileName,
  mimeType: attachment.mimeType,
  durationSeconds: attachment.durationSeconds,
  transcript: transcriptView(attachment.transcription),
  uploader: uploader ?? null,
  processedBy: processedBy ?? null,
})

/** The issue's sources, oldest first, as the app shows them. */
export const listSourcesOf = async(issueId: number) =>
  (await issueSourcesService.list({ where: { issueId }, with: SOURCE_WITH, orderBy: { creationTimestamp: "asc", id: "asc" } })).map(toSourceView)

/** One of the issue's sources, as the app shows it; `null` when it isn't the issue's. */
export const findSourceView = async(issueId: number, sourceId: number) => {
  const [row] = await issueSourcesService.list({ where: { id: sourceId, issueId }, with: SOURCE_WITH, limit: 1 })
  return row ? toSourceView(row) : null
}

const nullable = (type: string) => ({ type: [type, "null"] })
const person = { type: "object", properties: { id: { type: "number" }, name: { type: "string" } }, required: ["id", "name"] } as const

/** A proposed change, every kind in one shape: `kind` says which properties it has (see SourceChange). */
export const sourceChangeSchema = {
  type: "object",
  properties: {
    id: { type: "number" },
    kind: { type: "string", enum: CHANGE_KINDS },
    body: { type: "string", minLength: 1, maxLength: 20000 },
    fieldId: { type: "number" },
    name: { type: "string" },
    from: nullable("string"),
    value: { type: "string" },
    optionIds: { type: "array", maxItems: 100, items: { type: "number" } },
    text: { type: "string", minLength: 1, maxLength: 500 },
    assigneeId: nullable("number"),
    due: { type: ["string", "null"], pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
    reminder: { type: "boolean" },
    statusId: { type: "number" },
    priority: { type: "string", enum: Object.values(ISSUE_PRIORITY) },
    title: { type: "string", minLength: 1, maxLength: 255 },
  },
  required: ["id", "kind"],
} as const

/**
 * A change as a request sends it: its id and kind checked here, the rest by the code that uses it
 * (the full schema is too deep for the body's type to be inferred).
 */
export const sourceChangeBodySchema = {
  type: "object",
  properties: {
    id: { type: "number" },
    kind: { type: "string", enum: CHANGE_KINDS },
  },
  required: ["id", "kind"],
  additionalProperties: true,
} as const

const sourceTranscriptSchema = {
  type: "object",
  properties: {
    // MOCK: placeholder lines, not what's said (real transcription is off)
    provider: { type: "string", enum: Object.values(TRANSCRIPTION_PROVIDER) },
    // e.g. "it-IT"
    language: nullable("string"),
    speakers: { type: "array", items: TRANSCRIPT_SPEAKER_SCHEMA },
    lines: {
      type: "array",
      items: {
        type: "object",
        properties: {
          // seconds into the recording
          at: { type: "number" },
          // the label (e.g. "spk_0") and the name it goes by
          speaker: { type: "string" },
          speakerName: { type: "string" },
          text: { type: "string" },
        },
        required: ["at", "speaker", "speakerName", "text"],
      },
    },
  },
  required: ["provider", "language", "speakers", "lines"],
} as const

export const issueSourceSchema = {
  $id: "issueSourceSchema",
  type: "object",
  properties: {
    id: { type: "number" },
    issueId: { type: "number" },
    attachmentId: { type: "number" },
    fileName: { type: "string" },
    mimeType: { type: "string" },
    // recordings only
    durationSeconds: nullable("number"),
    // recordings, once transcribed; play them with getIssueAttachmentDownloadUrl
    transcript: { anyOf: [sourceTranscriptSchema, { type: "null" }] },
    uploader: { anyOf: [person, { type: "null" }] },
    status: { type: "string", enum: ["PROCESSING", "TO_REVIEW", "PROCESSED", "FAILED"] },
    // FAILED only
    // anyOf, not an enum with null: the SDK generator keeps the null only this way
    failure: { anyOf: [{ type: "string", enum: ["UNSUPPORTED", "UNAVAILABLE", "FAILED"] }, { type: "null" }] },
    // from TO_REVIEW on
    review: {
      anyOf: [
        {
          type: "object",
          properties: {
            summary: { type: "string" },
            highlights: { type: "array", items: { type: "string" } },
            changes: { type: "array", items: sourceChangeSchema },
          },
          required: ["summary", "highlights", "changes"],
        },
        { type: "null" },
      ],
    },
    // decisions saved for later
    draft: {
      anyOf: [
        {
          type: "array",
          items: {
            type: "object",
            properties: { change: sourceChangeSchema, accepted: { type: "boolean" } },
            required: ["change", "accepted"],
          },
        },
        { type: "null" },
      ],
    },
    // PROCESSED: what was applied
    appliedChanges: { anyOf: [{ type: "array", items: sourceChangeSchema }, { type: "null" }] },
    processedBy: { anyOf: [person, { type: "null" }] },
    processedTimestamp: { type: ["string", "null"], format: "date-time" },
    creationTimestamp: { type: "string", format: "date-time" },
  },
  required: [
    "id", "issueId", "attachmentId", "fileName", "mimeType", "durationSeconds", "transcript", "uploader", "status", "failure",
    "review", "draft", "appliedChanges", "processedBy", "processedTimestamp", "creationTimestamp",
  ],
} as const
