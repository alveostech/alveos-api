import { index, integer, jsonb, pgEnum, pgTable, serial, timestamp } from "drizzle-orm/pg-core"
import { issueAttachmentsTable } from "./IssueAttachmentsTable"
import { issuesTable } from "./IssuesTable"
import { usersTable } from "./UsersTable"
import { ISSUE_SOURCE_FAILURE, ISSUE_SOURCE_STATUS, type SourceChange, type SourceDecision, type SourceReview } from "$types/issueSources"

export const issueSourceStatusEnum = pgEnum("ISSUE_SOURCE_STATUS", [
  ISSUE_SOURCE_STATUS.PROCESSING,
  ISSUE_SOURCE_STATUS.TO_REVIEW,
  ISSUE_SOURCE_STATUS.PROCESSED,
  ISSUE_SOURCE_STATUS.FAILED,
])

export const issueSourceFailureEnum = pgEnum("ISSUE_SOURCE_FAILURE", [
  ISSUE_SOURCE_FAILURE.UNSUPPORTED,
  ISSUE_SOURCE_FAILURE.UNAVAILABLE,
  ISSUE_SOURCE_FAILURE.FAILED,
])

// Evidence attached to an issue (a document, a screenshot) that the language model reviews in the
// background, proposing changes someone then accepts. Its file is an attachment of the issue
export const issueSourcesTable = pgTable("IssueSources", {
  id: serial().primaryKey(),
  issueId: integer().notNull().references(() => issuesTable.id, { onDelete: "cascade" }),
  attachmentId: integer().notNull().unique().references(() => issueAttachmentsTable.id, { onDelete: "cascade" }),
  // null once the account is deleted
  uploaderId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  status: issueSourceStatusEnum().notNull().default(ISSUE_SOURCE_STATUS.PROCESSING),
  // FAILED only
  failure: issueSourceFailureEnum(),
  // from TO_REVIEW on
  review: jsonb().$type<SourceReview>(),
  // decisions saved for later, while TO_REVIEW
  draft: jsonb().$type<SourceDecision[]>(),
  // PROCESSED: the changes applied, as accepted
  appliedChanges: jsonb().$type<SourceChange[]>(),
  // null once the account is deleted
  processedById: integer().references(() => usersTable.id, { onDelete: "set null" }),
  processedTimestamp: timestamp({ withTimezone: true }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.issueId),
  index().on(table.uploaderId, table.status),
])

export type IssueSourceSchema = typeof issueSourcesTable.$inferSelect
export type NewIssueSourceSchema = typeof issueSourcesTable.$inferInsert
