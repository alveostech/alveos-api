import { issueTypesTable } from "$schemas/IssueTypesTable"
import { ISSUE_PRIORITY } from "$types/issues"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"
import { z } from "zod"

const slaTargetSchema = z.object({
  firstResponseHours: z.number(),
  resolutionHours: z.number(),
})

// the jsonb column has no shape of its own: spelled out so the SDK gets a typed object
export const issueTypeSchema = zodToJsonSchema(
  "issueTypeSchema",
  selectSchema(issueTypesTable).extend({
    slaTargets: z.object({
      [ISSUE_PRIORITY.URGENT]: slaTargetSchema,
      [ISSUE_PRIORITY.HIGH]: slaTargetSchema,
      [ISSUE_PRIORITY.MEDIUM]: slaTargetSchema,
      [ISSUE_PRIORITY.LOW]: slaTargetSchema,
    }),
  }),
)

export const schemas = [issueTypeSchema]
