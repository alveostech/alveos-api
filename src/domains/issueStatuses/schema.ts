import { issueStatusesTable } from "$schemas/IssueStatusesTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"
import { z } from "zod"

export const issueStatusSchema = zodToJsonSchema("issueStatusSchema", selectSchema(issueStatusesTable))

// as the department's settings list it: with how many issues use it
export const issueStatusListItemSchema = zodToJsonSchema(
  "issueStatusListItemSchema",
  selectSchema(issueStatusesTable).extend({ issueCount: z.number() }),
)

export const schemas = [issueStatusSchema, issueStatusListItemSchema]
