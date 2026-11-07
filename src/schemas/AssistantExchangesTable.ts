import { index, integer, jsonb, pgEnum, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core"
import { assistantConversationsTable } from "./AssistantConversationsTable"
import { ASSISTANT_EXCHANGE_STATUS, type AssistantIssueLink, type AssistantKnowledgeSource } from "$types/assistant"

export const assistantExchangeStatusEnum = pgEnum("ASSISTANT_EXCHANGE_STATUS", [
  ASSISTANT_EXCHANGE_STATUS.ANSWERING,
  ASSISTANT_EXCHANGE_STATUS.ANSWERED,
  ASSISTANT_EXCHANGE_STATUS.FAILED,
])

// One question of a saved conversation and Alvy's answer. Saved as it's asked, so the files sent with
// it and the actions proposed while answering can point at it
export const assistantExchangesTable = pgTable("AssistantExchanges", {
  id: serial().primaryKey(),
  conversationId: integer().notNull().references(() => assistantConversationsTable.id, { onDelete: "cascade" }),
  question: text().notNull(),
  status: assistantExchangeStatusEnum().notNull().default(ASSISTANT_EXCHANGE_STATUS.ANSWERING),
  // Markdown, once ANSWERED; while ANSWERING, what's written so far (liveAnswers)
  answer: text(),
  links: jsonb().$type<AssistantIssueLink[]>().notNull().default([]),
  sources: jsonb().$type<AssistantKnowledgeSource[]>().notNull().default([]),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.conversationId),
])

export type AssistantExchangeSchema = typeof assistantExchangesTable.$inferSelect
export type NewAssistantExchangeSchema = typeof assistantExchangesTable.$inferInsert
