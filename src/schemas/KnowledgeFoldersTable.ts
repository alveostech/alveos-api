import { type AnyPgColumn, index, integer, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { organizationsTable } from "./OrganizationsTable"
import { departmentsTable } from "./DepartmentsTable"

// The space is the organization's (departmentId null) or a department's; a folder never changes space
export const knowledgeFoldersTable = pgTable("KnowledgeFolders", {
  id: serial().primaryKey(),
  organizationId: integer().notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  departmentId: integer().references(() => departmentsTable.id, { onDelete: "cascade" }),
  // null for a folder at the root of its space; deleting a folder deletes its whole subtree
  parentId: integer().references((): AnyPgColumn => knowledgeFoldersTable.id, { onDelete: "cascade" }),
  name: varchar({ length: 255 }).notNull(),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updateTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, table => [
  index().on(table.organizationId, table.departmentId),
  index().on(table.parentId),
])

export type KnowledgeFolderSchema = typeof knowledgeFoldersTable.$inferSelect
export type NewKnowledgeFolderSchema = typeof knowledgeFoldersTable.$inferInsert
