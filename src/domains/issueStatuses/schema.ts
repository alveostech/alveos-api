import { issueStatusesTable } from "$schemas/IssueStatusesTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"

export const issueStatusSchema = zodToJsonSchema("issueStatusSchema", selectSchema(issueStatusesTable))

export const schemas = [issueStatusSchema]
