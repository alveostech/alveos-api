import { index, integer, pgEnum, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { issueMessagesTable } from "./IssueMessagesTable"
import { issuesTable } from "./IssuesTable"
import { usersTable } from "./UsersTable"
import { ISSUE_ATTACHMENT_STATUS } from "$types/issues"

export const issueAttachmentStatusEnum = pgEnum("ISSUE_ATTACHMENT_STATUS", [
  ISSUE_ATTACHMENT_STATUS.PENDING,
  ISSUE_ATTACHMENT_STATUS.READY,
])

// A file sent with a message, in the issueAttachments bucket at s3Key. Uploaded first, then
// carried by the message that's posted with it
export const issueAttachmentsTable = pgTable("IssueAttachments", {
  id: serial().primaryKey(),
  issueId: integer().notNull().references(() => issuesTable.id, { onDelete: "cascade" }),
  // null until a message is posted with it
  messageId: integer().references(() => issueMessagesTable.id, { onDelete: "cascade" }),
  // null once the account is deleted
  uploaderId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  s3Key: varchar({ length: 1024 }).notNull().unique(),
  fileName: varchar({ length: 255 }).notNull(),
  mimeType: varchar({ length: 255 }).notNull(),
  size: integer().notNull(),
  status: issueAttachmentStatusEnum().notNull().default(ISSUE_ATTACHMENT_STATUS.PENDING),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.messageId),
])

export type IssueAttachmentSchema = typeof issueAttachmentsTable.$inferSelect
export type NewIssueAttachmentSchema = typeof issueAttachmentsTable.$inferInsert
