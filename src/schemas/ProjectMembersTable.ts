import { integer, pgTable, serial, timestamp, unique } from "drizzle-orm/pg-core"
import { organizationUsersTable } from "./OrganizationUsersTable"
import { projectUserRoleEnum, projectsTable } from "./ProjectsTable"

export const projectMembersTable = pgTable("ProjectMembers", {
  id: serial().primaryKey(),
  projectId: integer().notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  organizationUserId: integer().notNull().references(() => organizationUsersTable.id, { onDelete: "cascade" }),
  role: projectUserRoleEnum().notNull(),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique().on(table.projectId, table.organizationUserId),
])

export type ProjectMemberSchema = typeof projectMembersTable.$inferSelect
export type NewProjectMemberSchema = typeof projectMembersTable.$inferInsert
