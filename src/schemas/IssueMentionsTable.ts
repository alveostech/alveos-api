import { index, integer, pgTable, serial, timestamp, unique } from "drizzle-orm/pg-core"
import { issueMessagesTable } from "./IssueMessagesTable"
import { issuesTable } from "./IssuesTable"
import { usersTable } from "./UsersTable"

// A person mentioned in a message: what their Mentions list shows
export const issueMentionsTable = pgTable("IssueMentions", {
  id: serial().primaryKey(),
  messageId: integer().notNull().references(() => issueMessagesTable.id, { onDelete: "cascade" }),
  // the message's issue, so a person's mentions reach it without going through the message
  issueId: integer().notNull().references(() => issuesTable.id, { onDelete: "cascade" }),
  userId: integer().notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  // null while unread
  readTimestamp: timestamp({ withTimezone: true }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique().on(table.messageId, table.userId),
  index().on(table.userId, table.creationTimestamp),
])

export type IssueMentionSchema = typeof issueMentionsTable.$inferSelect
export type NewIssueMentionSchema = typeof issueMentionsTable.$inferInsert
