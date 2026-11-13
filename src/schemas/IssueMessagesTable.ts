import { type AnyPgColumn, boolean, index, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core"
import { issueOriginEnum } from "./IssueOriginEnum"
import { issueSourcesTable } from "./IssueSourcesTable"
import { issuesTable } from "./IssuesTable"
import { usersTable } from "./UsersTable"
import { ISSUE_ORIGIN } from "$types/issues"

// An issue's conversation: replies the requester sees, and internal notes only the team sees
export const issueMessagesTable = pgTable("IssueMessages", {
  id: serial().primaryKey(),
  issueId: integer().notNull().references(() => issuesTable.id, { onDelete: "cascade" }),
  // null once the account is deleted
  authorId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  // Markdown
  body: text().notNull(),
  internal: boolean().notNull().default(false),
  // the source whose review wrote it (an accepted note); null when written by hand
  sourceId: integer().references((): AnyPgColumn => issueSourcesTable.id, { onDelete: "set null" }),
  // where it was written from; messages written before the column existed are UI
  origin: issueOriginEnum().notNull().default(ISSUE_ORIGIN.UI),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.issueId, table.creationTimestamp),
])

export type IssueMessageSchema = typeof issueMessagesTable.$inferSelect
export type NewIssueMessageSchema = typeof issueMessagesTable.$inferInsert
