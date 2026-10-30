import { date, index, integer, pgTable, serial, text } from "drizzle-orm/pg-core"
import { customFieldOptionsTable } from "./CustomFieldOptionsTable"
import { customFieldsTable } from "./CustomFieldsTable"
import { issuesTable } from "./IssuesTable"

// One row per value: a multi-select has one per option picked, the other kinds one at most.
// Only the column of the field's kind is set
export const issueFieldValuesTable = pgTable("IssueFieldValues", {
  id: serial().primaryKey(),
  issueId: integer().notNull().references(() => issuesTable.id, { onDelete: "cascade" }),
  fieldId: integer().notNull().references(() => customFieldsTable.id, { onDelete: "cascade" }),
  text: text(),
  // a local calendar date, YYYY-MM-DD
  date: date({ mode: "string" }),
  optionId: integer().references(() => customFieldOptionsTable.id, { onDelete: "cascade" }),
}, table => [
  index().on(table.issueId, table.fieldId),
  index().on(table.fieldId),
  index().on(table.optionId),
])

export type IssueFieldValueSchema = typeof issueFieldValuesTable.$inferSelect
export type NewIssueFieldValueSchema = typeof issueFieldValuesTable.$inferInsert
