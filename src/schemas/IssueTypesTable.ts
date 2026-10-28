import { sql } from "drizzle-orm"
import { boolean, index, integer, jsonb, pgEnum, pgTable, serial, timestamp, uniqueIndex, varchar } from "drizzle-orm/pg-core"
import { departmentsTable } from "./DepartmentsTable"
import { ISSUE_TYPE_COLOR, type SlaTargets } from "$types/issues"

export const issueTypeColorEnum = pgEnum("ISSUE_TYPE_COLOR", [
  ISSUE_TYPE_COLOR.ZINC,
  ISSUE_TYPE_COLOR.RED,
  ISSUE_TYPE_COLOR.ORANGE,
  ISSUE_TYPE_COLOR.AMBER,
  ISSUE_TYPE_COLOR.GREEN,
  ISSUE_TYPE_COLOR.CYAN,
  ISSUE_TYPE_COLOR.BLUE,
  ISSUE_TYPE_COLOR.VIOLET,
])

// Defined per department by its admins; a type switches on behaviour. Never deleted, only archived
export const issueTypesTable = pgTable("IssueTypes", {
  id: serial().primaryKey(),
  departmentId: integer().notNull().references(() => departmentsTable.id, { onDelete: "cascade" }),
  name: varchar({ length: 255 }).notNull(),
  color: issueTypeColorEnum().notNull(),
  // issues of this type have a customer: the public page creates them
  hasRequester: boolean().notNull().default(false),
  publicReplies: boolean().notNull().default(false),
  slaEnabled: boolean().notNull().default(false),
  // kept while SLA is switched off, so switching it back on restores them
  slaTargets: jsonb().$type<SlaTargets>().notNull(),
  archived: boolean().notNull().default(false),
  position: integer().notNull(),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.departmentId, table.position),
  // at most one customer type per department
  uniqueIndex("IssueTypes_one_requester_per_department").on(table.departmentId).where(sql`${table.hasRequester}`),
])

export type IssueTypeSchema = typeof issueTypesTable.$inferSelect
export type NewIssueTypeSchema = typeof issueTypesTable.$inferInsert
