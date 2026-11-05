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

export const schemas = [assistantFileSchema, assistantActionSchema]
