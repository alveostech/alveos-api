import { boolean, date, integer, pgEnum, pgTable, serial, text, timestamp, varchar } from "drizzle-orm/pg-core"
import { departmentsTable } from "./DepartmentsTable"
import { organizationsTable } from "./OrganizationsTable"
import { usersTable } from "./UsersTable"
import { PROJECT_ISSUE_SHARERS, PROJECT_MEMBER_MANAGERS, PROJECT_STATUS, PROJECT_USER_ROLE } from "$types/projects"

export const projectStatusEnum = pgEnum("PROJECT_STATUS", [PROJECT_STATUS.ACTIVE, PROJECT_STATUS.COMPLETED, PROJECT_STATUS.ARCHIVED])

export const projectMemberManagersEnum = pgEnum("PROJECT_MEMBER_MANAGERS", [PROJECT_MEMBER_MANAGERS.ADMINS, PROJECT_MEMBER_MANAGERS.MEMBERS])
export const projectIssueSharersEnum = pgEnum("PROJECT_ISSUE_SHARERS", [
  PROJECT_ISSUE_SHARERS.ADMINS,
  PROJECT_ISSUE_SHARERS.MEMBERS,
  PROJECT_ISSUE_SHARERS.EVERYONE,
])
export const projectUserRoleEnum = pgEnum("PROJECT_USER_ROLE", [PROJECT_USER_ROLE.ADMIN, PROJECT_USER_ROLE.MEMBER])

// A grouping of work across departments, inside one organization
export const projectsTable = pgTable("Projects", {
  id: serial().primaryKey(),
  organizationId: integer().notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  // fixed once created. "no action", not "restrict": checked at the end of the statement, so deleting
  // the organization (which cascades to its departments and projects alike) still works
  leadDepartmentId: integer().notNull().references(() => departmentsTable.id, { onDelete: "no action" }),
  creatorId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  name: varchar({ length: 255 }).notNull(),
  description: text().notNull().default(""),
  status: projectStatusEnum().notNull().default(PROJECT_STATUS.ACTIVE),
  // set when archived, cleared when restored: the archives job deletes it after the organization's archivedProjectsRetentionDays, if set
  archivedAt: timestamp({ withTimezone: true }),
  startDate: date({ mode: "string" }),
  endDate: date({ mode: "string" }),
  manageMembers: projectMemberManagersEnum().notNull().default(PROJECT_MEMBER_MANAGERS.ADMINS),
  defaultRole: projectUserRoleEnum().notNull().default(PROJECT_USER_ROLE.MEMBER),
  wholeDepartment: boolean().notNull().default(true),
  shareIssues: projectIssueSharersEnum().notNull().default(PROJECT_ISSUE_SHARERS.MEMBERS),
  // whether someone with a shared issue sees which project it's in
  showProjectName: boolean().notNull().default(false),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updateTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
})

export type ProjectSchema = typeof projectsTable.$inferSelect
export type NewProjectSchema = typeof projectsTable.$inferInsert
