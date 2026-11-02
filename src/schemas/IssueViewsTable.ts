import { boolean, index, integer, jsonb, pgEnum, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { departmentsTable } from "./DepartmentsTable"
import { usersTable } from "./UsersTable"
import { ISSUE_VIEW_LAYOUT } from "$types/issues"
import type { StructuredFilter } from "$utils/drizzle/filters"

export const issueViewLayoutEnum = pgEnum("ISSUE_VIEW_LAYOUT", [ISSUE_VIEW_LAYOUT.BOARD, ISSUE_VIEW_LAYOUT.LIST])

// A saved view of a department's issues: its "+ Filter" filters, layout and board columns.
// Only its owner sees it, unless it's shared with the department.
export const issueViewsTable = pgTable("IssueViews", {
  id: serial().primaryKey(),
  departmentId: integer().notNull().references(() => departmentsTable.id, { onDelete: "cascade" }),
  ownerId: integer().notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  name: varchar({ length: 255 }).notNull(),
  layout: issueViewLayoutEnum().notNull().default(ISSUE_VIEW_LAYOUT.BOARD),
  // as the department's issue listing takes them
  filters: jsonb().$type<StructuredFilter[]>().notNull().default([]),
  // board columns left out; a status deleted later is simply ignored
  hiddenStatusIds: integer().array().notNull().default([]),
  shared: boolean().notNull().default(false),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updateTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, table => [
  index().on(table.departmentId),
])

export type IssueViewSchema = typeof issueViewsTable.$inferSelect
export type NewIssueViewSchema = typeof issueViewsTable.$inferInsert
