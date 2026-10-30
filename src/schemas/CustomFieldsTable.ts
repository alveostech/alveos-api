import { index, integer, pgEnum, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { departmentsTable } from "./DepartmentsTable"
import { CUSTOM_FIELD_KIND } from "$types/issues"

export const customFieldKindEnum = pgEnum("CUSTOM_FIELD_KIND", [
  CUSTOM_FIELD_KIND.TEXT,
  CUSTOM_FIELD_KIND.SINGLE_SELECT,
  CUSTOM_FIELD_KIND.MULTI_SELECT,
  CUSTOM_FIELD_KIND.DATE,
])

// Defined per department by its admins; each issue type picks which ones it uses
export const customFieldsTable = pgTable("CustomFields", {
  id: serial().primaryKey(),
  departmentId: integer().notNull().references(() => departmentsTable.id, { onDelete: "cascade" }),
  name: varchar({ length: 255 }).notNull(),
  // never changes: a different kind needs a new field
  kind: customFieldKindEnum().notNull(),
  // archived fields stay read-only on the issues that have a value
  archivedAt: timestamp({ withTimezone: true }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.departmentId),
])

export type CustomFieldSchema = typeof customFieldsTable.$inferSelect
export type NewCustomFieldSchema = typeof customFieldsTable.$inferInsert
