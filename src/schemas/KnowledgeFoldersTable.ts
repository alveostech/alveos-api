import { sql } from "drizzle-orm"
import { type AnyPgColumn, check, index, integer, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { organizationsTable } from "./OrganizationsTable"
import { departmentsTable } from "./DepartmentsTable"
import { projectsTable } from "./ProjectsTable"

// The space is the organization's (departmentId and projectId null), a department's or a project's; a folder never changes space
export const knowledgeFoldersTable = pgTable("KnowledgeFolders", {
  id: serial().primaryKey(),
  organizationId: integer().notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  departmentId: integer().references(() => departmentsTable.id, { onDelete: "cascade" }),
  projectId: integer().references(() => projectsTable.id, { onDelete: "cascade" }),
  // null for a folder at the root of its space; deleting a folder deletes its whole subtree
  parentId: integer().references((): AnyPgColumn => knowledgeFoldersTable.id, { onDelete: "cascade" }),
  name: varchar({ length: 255 }).notNull(),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updateTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, table => [
  index().on(table.organizationId, table.departmentId),
  index().on(table.parentId),
  index().on(table.projectId),
  check("KnowledgeFolders_one_space", sql`${table.departmentId} IS NULL OR ${table.projectId} IS NULL`),
])

export type KnowledgeFolderSchema = typeof knowledgeFoldersTable.$inferSelect
export type NewKnowledgeFolderSchema = typeof knowledgeFoldersTable.$inferInsert
