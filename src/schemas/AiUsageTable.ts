import { bigint, index, integer, pgEnum, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { creationDraftsTable } from "./CreationDraftsTable"
import { organizationsTable } from "./OrganizationsTable"
import { usersTable } from "./UsersTable"
import { AI_USAGE_OPERATION } from "$types/aiUsage"

export const aiUsageOperationEnum = pgEnum("AI_USAGE_OPERATION", [
  AI_USAGE_OPERATION.KNOWLEDGE_INDEXING,
  AI_USAGE_OPERATION.KNOWLEDGE_SEARCH,
  AI_USAGE_OPERATION.ISSUE_INDEXING,
  AI_USAGE_OPERATION.ISSUE_SEARCH,
  AI_USAGE_OPERATION.SOURCE_REVIEW,
  AI_USAGE_OPERATION.ASSISTANT,
  AI_USAGE_OPERATION.REPLY_DRAFT,
  AI_USAGE_OPERATION.ARTICLE_DRAFT,
  AI_USAGE_OPERATION.TRANSCRIPTION,
  AI_USAGE_OPERATION.CREATION_DRAFT,
  AI_USAGE_OPERATION.PROMPT_PREVIEW,
])

// One row per call to an AI model: what an organization (and who in it) used, for cost and future AI credits
export const aiUsageTable = pgTable("AiUsage", {
  id: serial().primaryKey(),
  // null while an organization is being created (creationDraftId): moved to it once it's confirmed
  organizationId: integer().references(() => organizationsTable.id, { onDelete: "cascade" }),
  // the creation draft the call was made for, if any
  creationDraftId: integer().references(() => creationDraftsTable.id, { onDelete: "set null" }),
  // null for background work (indexing), or once the account is deleted
  userId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  operation: aiUsageOperationEnum().notNull(),
  modelId: varchar({ length: 255 }).notNull(),
  inputTokens: integer().notNull(),
  // 0 for embeddings, which have no output
  outputTokens: integer().notNull().default(0),
  // the seconds of audio a transcription model billed (its tokens are 0); null for every other call
  audioSeconds: integer(),
  // what the call cost, in micro-USD, at the model's price when it was made: a later price change never
  // rewrites it. Null while the model has no price (filled in once the staff sets one)
  costMicroUsd: bigint({ mode: "number" }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.organizationId, table.creationTimestamp),
])

export type AiUsageSchema = typeof aiUsageTable.$inferSelect
