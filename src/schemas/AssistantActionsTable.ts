import { index, integer, jsonb, pgEnum, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { assistantExchangesTable } from "./AssistantExchangesTable"
import { organizationsTable } from "./OrganizationsTable"
import { usersTable } from "./UsersTable"
import { ASSISTANT_ACTION_STATUS, ASSISTANT_ACTION_TYPE, type AssistantActionEvidence, type AssistantActionOutcome, type AssistantActionPreview } from "$types/assistant"

export const assistantActionTypeEnum = pgEnum("ASSISTANT_ACTION_TYPE", [
  ASSISTANT_ACTION_TYPE.CREATE_ISSUE,
  ASSISTANT_ACTION_TYPE.UPDATE_ISSUE,
  ASSISTANT_ACTION_TYPE.CREATE_ARTICLE_DRAFT,
  ASSISTANT_ACTION_TYPE.UPDATE_ARTICLE,
  ASSISTANT_ACTION_TYPE.SAVE_FILE_TO_KNOWLEDGE,
])

export const assistantActionStatusEnum = pgEnum("ASSISTANT_ACTION_STATUS", [
  ASSISTANT_ACTION_STATUS.PROPOSED,
  ASSISTANT_ACTION_STATUS.DONE,
  ASSISTANT_ACTION_STATUS.FAILED,
  ASSISTANT_ACTION_STATUS.DISMISSED,
])

// Something Alvy proposed to do for the person who asked. Kept here, not sent back by the client, so
// what's confirmed is exactly what was proposed, or what the person edited it to (a create-issue
// proposal), checked again; permissions are checked when it's confirmed
export const assistantActionsTable = pgTable("AssistantActions", {
  id: serial().primaryKey(),
  organizationId: integer().notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  userId: integer().notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  type: assistantActionTypeEnum().notNull(),
  // the tool's validated input, as its type's schema in src/domains/assistant/actions
  input: jsonb().$type<Record<string, unknown>>().notNull(),
  // what the app shows before it's confirmed
  preview: jsonb().$type<AssistantActionPreview>().notNull(),
  status: assistantActionStatusEnum().notNull().default(ASSISTANT_ACTION_STATUS.PROPOSED),
  outcome: jsonb().$type<AssistantActionOutcome>(),
  error: varchar({ length: 1000 }),
  // the question of a saved conversation it was proposed in; kept (DISMISSED if still PROPOSED) when the conversation is deleted
  exchangeId: integer().references(() => assistantExchangesTable.id, { onDelete: "set null" }),
  // what it draws on, when Alvy tells
  evidence: jsonb().$type<AssistantActionEvidence>(),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
  resolvedTimestamp: timestamp({ withTimezone: true }),
}, table => [
  index().on(table.userId, table.organizationId),
  index().on(table.exchangeId),
])

export type AssistantActionSchema = typeof assistantActionsTable.$inferSelect
export type NewAssistantActionSchema = typeof assistantActionsTable.$inferInsert
