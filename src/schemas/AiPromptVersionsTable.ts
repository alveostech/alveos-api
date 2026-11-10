import { sql } from "drizzle-orm"
import { type AnyPgColumn, boolean, index, integer, pgEnum, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core"
import { organizationsTable } from "./OrganizationsTable"
import { usersTable } from "./UsersTable"
import { AI_PROMPT_KEY } from "$types/aiPrompts"

export const aiPromptKeyEnum = pgEnum("AI_PROMPT_KEY", [
  AI_PROMPT_KEY.ASSISTANT,
  AI_PROMPT_KEY.REPLY_DRAFT,
  AI_PROMPT_KEY.ISSUE_ARTICLE_DRAFT,
  AI_PROMPT_KEY.DOCUMENT_ARTICLE_DRAFT,
  AI_PROMPT_KEY.SOURCE_REVIEW,
  AI_PROMPT_KEY.TRANSCRIPTION_SPEAKERS,
  AI_PROMPT_KEY.ORGANIZATION_CREATION,
  AI_PROMPT_KEY.PROJECT_CREATION,
  AI_PROMPT_KEY.ISSUE_FROM_FILE,
  AI_PROMPT_KEY.CREATION_SUMMARY,
])

// A system prompt written by the staff, replacing the one in the code: globally (organizationId null) or for one
// organization, which wins over the global one. Every save is a new version; the one in use is `active`, at most
// one per prompt and scope. None active: the global one, then the code's
export const aiPromptVersionsTable = pgTable("AiPromptVersions", {
  id: serial().primaryKey(),
  promptKey: aiPromptKeyEnum().notNull(),
  // null: the global prompt
  organizationId: integer().references(() => organizationsTable.id, { onDelete: "cascade" }),
  content: text().notNull(),
  // null once the staff member's account is deleted
  authorId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  // what it was written from: an earlier version (of this scope, or the global one for an organization's); null: the code's default
  basedOnVersionId: integer().references((): AnyPgColumn => aiPromptVersionsTable.id, { onDelete: "set null" }),
  active: boolean().notNull().default(false),
  // when it was last made the one in use; null if never
  activatedAt: timestamp({ withTimezone: true }),
  // when it was last tried with a preview: it can't be made the one in use before
  previewedAt: timestamp({ withTimezone: true }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.promptKey, table.organizationId, table.creationTimestamp),
  // one version in use per prompt and scope; the global scope is organization 0 here, as null never conflicts
  uniqueIndex("AiPromptVersions_active_unique").on(table.promptKey, sql`coalesce(${table.organizationId}, 0)`).where(sql`${table.active}`),
])

export type AiPromptVersionSchema = typeof aiPromptVersionsTable.$inferSelect
export type NewAiPromptVersionSchema = typeof aiPromptVersionsTable.$inferInsert
