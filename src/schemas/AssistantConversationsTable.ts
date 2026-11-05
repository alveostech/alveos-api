import { index, integer, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { organizationsTable } from "./OrganizationsTable"
import { usersTable } from "./UsersTable"

export const MAX_ASSISTANT_CONVERSATION_TITLE_LENGTH = 120

// A conversation with Alvy saved in its history (the Alvy page's activities). Only its owner sees it,
// in the organization it was started in. The home's quick questions aren't saved
export const assistantConversationsTable = pgTable("AssistantConversations", {
  id: serial().primaryKey(),
  organizationId: integer().notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  userId: integer().notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  title: varchar({ length: MAX_ASSISTANT_CONVERSATION_TITLE_LENGTH }).notNull(),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
  // the last question asked
  updatedTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.userId, table.organizationId, table.updatedTimestamp),
])

export type AssistantConversationSchema = typeof assistantConversationsTable.$inferSelect
export type NewAssistantConversationSchema = typeof assistantConversationsTable.$inferInsert
