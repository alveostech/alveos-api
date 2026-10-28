import { issueTypesTable } from "$schemas/IssueTypesTable"
import { ISSUE_PRIORITY } from "$types/issues"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"
import { z } from "zod"

const slaTargetSchema = z.object({
  firstResponseHours: z.number(),
  resolutionHours: z.number(),
})

// the jsonb column has no shape of its own: spelled out so the SDK gets a typed object
const issueTypeZod = selectSchema(issueTypesTable).extend({
  slaTargets: z.object({
    [ISSUE_PRIORITY.URGENT]: slaTargetSchema,
    [ISSUE_PRIORITY.HIGH]: slaTargetSchema,
    [ISSUE_PRIORITY.MEDIUM]: slaTargetSchema,
    [ISSUE_PRIORITY.LOW]: slaTargetSchema,
  }),
})

export const issueTypeSchema = zodToJsonSchema("issueTypeSchema", issueTypeZod)

// as the department's settings list it: with how many issues use it
export const issueTypeListItemSchema = zodToJsonSchema(
  "issueTypeListItemSchema",
  issueTypeZod.extend({ issueCount: z.number() }),
)

export const schemas = [issueTypeSchema, issueTypeListItemSchema]
