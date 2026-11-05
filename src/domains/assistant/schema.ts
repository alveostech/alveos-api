import { assistantActionSchema } from "./actions/view"
import { assistantFilesTable } from "$schemas/AssistantFilesTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"

const assistantFileZod = selectSchema(assistantFilesTable).pick({
  id: true,
  fileName: true,
  mimeType: true,
  size: true,
  status: true,
  creationTimestamp: true,
})

export const assistantFileSchema = zodToJsonSchema("assistantFileSchema", assistantFileZod)

/** A knowledge base item an answer could draw on, with its passages (chunks), numbered as the answer cites it. */
export const KNOWLEDGE_SOURCE_SCHEMA = {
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
} as const

export const schemas = [assistantFileSchema, assistantActionSchema]
