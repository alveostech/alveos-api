import { boolean, index, integer, pgTable, serial, unique } from "drizzle-orm/pg-core"
import { customFieldsTable } from "./CustomFieldsTable"
import { issueTypesTable } from "./IssueTypesTable"

// The fields an issue type uses, in the order its form shows them. No row means the type doesn't use the field
export const issueTypeFieldsTable = pgTable("IssueTypeFields", {
  id: serial().primaryKey(),
  typeId: integer().notNull().references(() => issueTypesTable.id, { onDelete: "cascade" }),
  fieldId: integer().notNull().references(() => customFieldsTable.id, { onDelete: "cascade" }),
  required: boolean().notNull().default(false),
  position: integer().notNull(),
}, table => [
  unique().on(table.typeId, table.fieldId),
  index().on(table.fieldId),
])

export type IssueTypeFieldSchema = typeof issueTypeFieldsTable.$inferSelect
export type NewIssueTypeFieldSchema = typeof issueTypeFieldsTable.$inferInsert
