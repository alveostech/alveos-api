import { issueViewsTable } from "$schemas/IssueViewsTable"
import { FILTER_OPERATOR } from "$types/filters"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"
import { z } from "zod"

// the jsonb column has no shape of its own: spelled out so the SDK gets typed filters
const issueViewZod = selectSchema(issueViewsTable)
  .pick({ id: true, departmentId: true, ownerId: true, name: true, layout: true, hiddenStatusIds: true, shared: true })
  .extend({
    filters: z.array(z.object({ field: z.string(), operator: z.enum(FILTER_OPERATOR), values: z.array(z.string()) })),
    // whether the user can rename, change or delete it: its owner, and for a shared one the department's admins
    canManage: z.boolean(),
  })

export const issueViewSchema = zodToJsonSchema("issueViewSchema", issueViewZod)

export const schemas = [issueViewSchema]
