import { type AnyPgColumn, index, integer, jsonb, pgEnum, pgTable, serial, timestamp } from "drizzle-orm/pg-core"
import { issueSourcesTable } from "./IssueSourcesTable"
import { issuesTable } from "./IssuesTable"
import { usersTable } from "./UsersTable"
import { issueOriginEnum } from "./IssueOriginEnum"
import { ISSUE_EVENT_KIND, ISSUE_ORIGIN, type IssueEventPayload } from "$types/issues"

export const issueEventKindEnum = pgEnum("ISSUE_EVENT_KIND", [
  ISSUE_EVENT_KIND.CREATED,
  ISSUE_EVENT_KIND.STATUS_CHANGED,
  ISSUE_EVENT_KIND.ASSIGNEE_CHANGED,
  ISSUE_EVENT_KIND.PRIORITY_CHANGED,
  ISSUE_EVENT_KIND.DUE_CHANGED,
  ISSUE_EVENT_KIND.LABELS_CHANGED,
  ISSUE_EVENT_KIND.CHECKLIST_ITEM_ADDED,
  ISSUE_EVENT_KIND.CHECKLIST_ITEM_UPDATED,
  ISSUE_EVENT_KIND.FIELD_VALUE_CHANGED,
  ISSUE_EVENT_KIND.SHARED,
  ISSUE_EVENT_KIND.UNSHARED,
  ISSUE_EVENT_KIND.DEPARTMENT_CHANGED,
  ISSUE_EVENT_KIND.PROJECT_CHANGED,
])

// An issue's activity log: one row per change, written in the same transaction as the change.
// `payload`'s shape depends on `kind`, see IssueEventPayloads
export const issueEventsTable = pgTable("IssueEvents", {
  id: serial().primaryKey(),
  issueId: integer().notNull().references(() => issuesTable.id, { onDelete: "cascade" }),
  // null once the account is deleted
  actorId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  kind: issueEventKindEnum().notNull(),
  payload: jsonb().$type<IssueEventPayload>().notNull(),
  // the source whose review made the change, once accepted; null for a change made by hand
  sourceId: integer().references((): AnyPgColumn => issueSourcesTable.id, { onDelete: "set null" }),
  // where the change was made from; lines written before the column existed are UI
  origin: issueOriginEnum().notNull().default(ISSUE_ORIGIN.UI),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.issueId, table.creationTimestamp),
])

export type IssueEventSchema = typeof issueEventsTable.$inferSelect
export type NewIssueEventSchema = typeof issueEventsTable.$inferInsert
