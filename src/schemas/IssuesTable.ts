import { date, index, integer, pgEnum, pgTable, serial, text, timestamp, unique, varchar } from "drizzle-orm/pg-core"
import { departmentsTable } from "./DepartmentsTable"
import { issueStatusesTable } from "./IssueStatusesTable"
import { issueTypesTable } from "./IssueTypesTable"
import { projectsTable } from "./ProjectsTable"
import { usersTable } from "./UsersTable"
import { ISSUE_CHANNEL, ISSUE_PRIORITY } from "$types/issues"

// declared in priority order: sorting by the column puts URGENT first
export const issuePriorityEnum = pgEnum("ISSUE_PRIORITY", [
  ISSUE_PRIORITY.URGENT,
  ISSUE_PRIORITY.HIGH,
  ISSUE_PRIORITY.MEDIUM,
  ISSUE_PRIORITY.LOW,
])

export const issueChannelEnum = pgEnum("ISSUE_CHANNEL", [
  ISSUE_CHANNEL.INTERNAL,
  ISSUE_CHANNEL.PUBLIC_PAGE,
  ISSUE_CHANNEL.EMAIL,
])

// An issue lives in its home department forever and uses that department's statuses and types
export const issuesTable = pgTable("Issues", {
  id: serial().primaryKey(),
  departmentId: integer().notNull().references(() => departmentsTable.id, { onDelete: "cascade" }),
  // shown as <department issuePrefix>-<number>; numbered per department, from Departments.nextIssueNumber
  number: integer().notNull(),
  // a status or type with issues can't go: deleting a status moves its issues first, types are only archived.
  // "no action", not "restrict": checked at the end of the statement, so deleting the department
  // (which cascades to its statuses, types and issues alike) still works
  typeId: integer().notNull().references(() => issueTypesTable.id, { onDelete: "no action" }),
  statusId: integer().notNull().references(() => issueStatusesTable.id, { onDelete: "no action" }),
  // at most one project, of the same organization
  projectId: integer().references(() => projectsTable.id, { onDelete: "set null" }),
  priority: issuePriorityEnum().notNull(),
  assigneeId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  creatorId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  title: varchar({ length: 255 }).notNull(),
  // Markdown
  description: text().notNull().default(""),
  due: date({ mode: "string" }),
  // free tags for filtering only
  labels: text().array().notNull().default([]),
  // who the issue is for, until customers have accounts
  requesterName: varchar({ length: 255 }),
  channel: issueChannelEnum().notNull().default(ISSUE_CHANNEL.INTERNAL),
  openedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updateTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  // set when the issue reaches a Done status, cleared when it leaves it
  closedAt: timestamp({ withTimezone: true }),
  // SLA clock, counted 24/7 (see domains/issues/sla.ts): it stops in Waiting and Done statuses.
  // Since when it's stopped, and the minutes of the earlier stops
  slaStoppedSince: timestamp({ withTimezone: true }),
  slaStoppedMinutes: integer().notNull().default(0),
  // minutes the clock had run at the first response; null until then
  firstResponseMinutes: integer(),
  // when the SLA breach email went out for each target, so it goes once
  firstResponseBreachNotifiedAt: timestamp({ withTimezone: true }),
  resolutionBreachNotifiedAt: timestamp({ withTimezone: true }),
}, table => [
  unique().on(table.departmentId, table.number),
  index().on(table.departmentId, table.statusId),
  index().on(table.assigneeId),
  index().on(table.projectId),
])

export type IssueSchema = typeof issuesTable.$inferSelect
export type NewIssueSchema = typeof issuesTable.$inferInsert
