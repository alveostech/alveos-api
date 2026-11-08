import { assistantActionSchema } from "./actions/view"
import { assistantFilesTable } from "$schemas/AssistantFilesTable"
import { TRANSCRIPT_SPEAKER_SCHEMA } from "$domains/transcriptions/schema"
import { TRANSCRIPTION_FAILURE } from "$types/transcriptions"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"

const assistantFileZod = selectSchema(assistantFilesTable).pick({
  id: true,
  fileName: true,
  mimeType: true,
  size: true,
  status: true,
  durationSeconds: true,
  creationTimestamp: true,
})

export const assistantFileSchema = zodToJsonSchema("assistantFileSchema", assistantFileZod)

/** A file with how its transcription went, for a recording: why it failed, and its speakers once done. */
export const assistantFileDetailSchema = {
  $id: "assistantFileDetailSchema",
  type: "object",
  properties: {
    file: assistantFileSchema,
    // FAILED recordings: UNSUPPORTED (a file it can't read), UNAVAILABLE (the provider didn't answer) or FAILED
    failure: { anyOf: [{ type: "string", enum: Object.values(TRANSCRIPTION_FAILURE) }, { type: "null" }] },
    // READY recordings
    speakers: { anyOf: [{ type: "array", items: TRANSCRIPT_SPEAKER_SCHEMA }, { type: "null" }] },
  },
  required: ["file", "failure", "speakers"],
} as const

/** A knowledge base item an answer could draw on, with its passages (chunks), numbered as the answer cites it. */
export const KNOWLEDGE_SOURCE_SCHEMA = {
  type: "object",
  properties: {
    number: { type: "number" },
    id: { type: "number" },
    type: { type: "string", enum: ["ARTICLE", "DOCUMENT", "WEBSITE"] },
    title: { type: "string" },
    departmentId: { type: ["number", "null"] },
    // missing on sources stored before project spaces
    projectId: { type: ["number", "null"] },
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
} as const

export const schemas = [assistantFileSchema, assistantFileDetailSchema, assistantActionSchema]
