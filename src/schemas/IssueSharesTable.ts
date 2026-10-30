import { index, integer, pgTable, serial, timestamp, unique } from "drizzle-orm/pg-core"
import { issuesTable } from "./IssuesTable"
import { usersTable } from "./UsersTable"

// People outside an issue's department who can read it and comment on it; see USER_ROLE.ISSUE_SHARED
export const issueSharesTable = pgTable("IssueShares", {
  id: serial().primaryKey(),
  issueId: integer().notNull().references(() => issuesTable.id, { onDelete: "cascade" }),
  userId: integer().notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  // null once the account is deleted
  sharedById: integer().references(() => usersTable.id, { onDelete: "set null" }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique().on(table.issueId, table.userId),
  index().on(table.userId, table.creationTimestamp),
])

export type IssueShareSchema = typeof issueSharesTable.$inferSelect
export type NewIssueShareSchema = typeof issueSharesTable.$inferInsert
