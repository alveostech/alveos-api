import { customFieldOptionsTable } from "$schemas/CustomFieldOptionsTable"
import { customFieldsTable } from "$schemas/CustomFieldsTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"
import { z } from "zod"

// as the department's settings list it: with how many issues use it and its options
export const customFieldSchema = zodToJsonSchema(
  "customFieldSchema",
  selectSchema(customFieldsTable).pick({ id: true, name: true, kind: true, archivedAt: true }).extend({
    issueCount: z.number(),
    // in the order people see them
    options: z.array(
      selectSchema(customFieldOptionsTable).pick({ id: true, name: true, archived: true }).extend({ issueCount: z.number() }),
    ),
  }),
)

export const schemas = [customFieldSchema]
