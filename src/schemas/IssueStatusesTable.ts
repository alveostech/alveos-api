import { index, integer, pgEnum, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { departmentsTable } from "./DepartmentsTable"
import { ISSUE_STATUS_KIND } from "$types/issues"

export const issueStatusKindEnum = pgEnum("ISSUE_STATUS_KIND", [
  ISSUE_STATUS_KIND.OPEN,
  ISSUE_STATUS_KIND.WAITING,
  ISSUE_STATUS_KIND.DONE,
])

// One list per department, shared by all its issue types, in board order (`position`, 0-based)
export const issueStatusesTable = pgTable("IssueStatuses", {
  id: serial().primaryKey(),
  departmentId: integer().notNull().references(() => departmentsTable.id, { onDelete: "cascade" }),
  name: varchar({ length: 255 }).notNull(),
  kind: issueStatusKindEnum().notNull(),
  position: integer().notNull(),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.departmentId, table.position),
])

export type IssueStatusSchema = typeof issueStatusesTable.$inferSelect
export type NewIssueStatusSchema = typeof issueStatusesTable.$inferInsert
