import { boolean, index, integer, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { customFieldsTable } from "./CustomFieldsTable"

// One choice of a select field; archived options stay on the issues that have them
export const customFieldOptionsTable = pgTable("CustomFieldOptions", {
  id: serial().primaryKey(),
  fieldId: integer().notNull().references(() => customFieldsTable.id, { onDelete: "cascade" }),
  name: varchar({ length: 255 }).notNull(),
  position: integer().notNull(),
  archived: boolean().notNull().default(false),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.fieldId, table.position),
])

export type CustomFieldOptionSchema = typeof customFieldOptionsTable.$inferSelect
export type NewCustomFieldOptionSchema = typeof customFieldOptionsTable.$inferInsert
