import { boolean, date, index, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core"
import { issuesTable } from "./IssuesTable"
import { usersTable } from "./UsersTable"

// A follow-up inside an issue, with an owner and a due date
export const issueChecklistItemsTable = pgTable("IssueChecklistItems", {
  id: serial().primaryKey(),
  issueId: integer().notNull().references(() => issuesTable.id, { onDelete: "cascade" }),
  text: text().notNull(),
  // null once the account is deleted
  creatorId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  assigneeId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  // a local calendar date, YYYY-MM-DD
  due: date({ mode: "string" }),
  // the owner asked for an email the morning it's due (the checklist reminders job sends it)
  reminder: boolean().notNull().default(false),
  // the due date the reminder went out for: moving the due date makes it due again
  reminderSentOn: date({ mode: "string" }),
  // set when ticked off, cleared when unticked
  doneAt: timestamp({ withTimezone: true }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updateTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, table => [
  index().on(table.issueId),
  index().on(table.assigneeId),
])

export type IssueChecklistItemSchema = typeof issueChecklistItemsTable.$inferSelect
export type NewIssueChecklistItemSchema = typeof issueChecklistItemsTable.$inferInsert
