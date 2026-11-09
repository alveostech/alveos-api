import { sql } from "drizzle-orm"
import { type AnyPgColumn, bigint, boolean, check, index, integer, pgEnum, pgTable, serial, text, timestamp, varchar } from "drizzle-orm/pg-core"
import { organizationsTable } from "./OrganizationsTable"
import { departmentsTable } from "./DepartmentsTable"
import { knowledgeFoldersTable } from "./KnowledgeFoldersTable"
import { usersTable } from "./UsersTable"
import { issuesTable } from "./IssuesTable"
import { projectsTable } from "./ProjectsTable"
import { transcriptionsTable } from "./TranscriptionsTable"
import { KNOWLEDGE_DOCUMENT_STATUS, KNOWLEDGE_DRAFT_FAILURE, KNOWLEDGE_DRAFT_STATUS, KNOWLEDGE_INDEX_PRIORITY, KNOWLEDGE_INDEX_STATUS, KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"

export const knowledgeItemTypeEnum = pgEnum("KNOWLEDGE_ITEM_TYPE", [
  KNOWLEDGE_ITEM_TYPE.ARTICLE,
  KNOWLEDGE_ITEM_TYPE.DOCUMENT,
  KNOWLEDGE_ITEM_TYPE.WEBSITE,
])

export const knowledgeDocumentStatusEnum = pgEnum("KNOWLEDGE_DOCUMENT_STATUS", [
  KNOWLEDGE_DOCUMENT_STATUS.PENDING,
  KNOWLEDGE_DOCUMENT_STATUS.READY,
])

export const knowledgeIndexStatusEnum = pgEnum("KNOWLEDGE_INDEX_STATUS", [
  KNOWLEDGE_INDEX_STATUS.PENDING,
  KNOWLEDGE_INDEX_STATUS.INDEXED,
  KNOWLEDGE_INDEX_STATUS.FAILED,
])

export const knowledgeDraftStatusEnum = pgEnum("KNOWLEDGE_DRAFT_STATUS", [
  KNOWLEDGE_DRAFT_STATUS.PROCESSING,
  KNOWLEDGE_DRAFT_STATUS.DONE,
  KNOWLEDGE_DRAFT_STATUS.FAILED,
])

export const knowledgeDraftFailureEnum = pgEnum("KNOWLEDGE_DRAFT_FAILURE", [
  KNOWLEDGE_DRAFT_FAILURE.UNSUPPORTED,
  KNOWLEDGE_DRAFT_FAILURE.UNAVAILABLE,
  KNOWLEDGE_DRAFT_FAILURE.FAILED,
])

// Declaration order is the sort order: HIGH comes first
export const knowledgeIndexPriorityEnum = pgEnum("KNOWLEDGE_INDEX_PRIORITY", [
  KNOWLEDGE_INDEX_PRIORITY.HIGH,
  KNOWLEDGE_INDEX_PRIORITY.LOW,
])

// One table for every item type: type-specific columns are nullable and required by the checks below
export const knowledgeItemsTable = pgTable("KnowledgeItems", {
  id: serial().primaryKey(),
  organizationId: integer().notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  departmentId: integer().references(() => departmentsTable.id, { onDelete: "cascade" }),
  // set for an item of a project's space; never together with departmentId
  projectId: integer().references(() => projectsTable.id, { onDelete: "cascade" }),
  // null for an item at the root of its space
  folderId: integer().references(() => knowledgeFoldersTable.id, { onDelete: "cascade" }),
  type: knowledgeItemTypeEnum().notNull(),
  title: varchar({ length: 255 }).notNull(),
  authorId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  // DOCUMENT only — the file lives in the knowledgeDocuments bucket at s3Key
  s3Key: varchar({ length: 1024 }).unique(),
  mimeType: varchar({ length: 255 }),
  // bigint: a video can be up to 2 GB
  size: bigint({ mode: "number" }),
  documentStatus: knowledgeDocumentStatusEnum(),
  // DOCUMENT recordings only — measured in the browser, then as transcribed
  durationSeconds: integer(),
  transcriptionId: integer().references(() => transcriptionsTable.id, { onDelete: "set null" }),
  // DOCUMENT only — an article draft asked of it: null when none was asked
  draftStatus: knowledgeDraftStatusEnum(),
  draftFailure: knowledgeDraftFailureEnum(),
  // ARTICLE only — Markdown source
  content: text(),
  // WEBSITE only — an http(s) URL
  url: varchar({ length: 2048 }),
  // ARTICLE only in practice: a draft is seen only by those who write its space, and never by search or the AI
  isDraft: boolean().notNull().default(false),
  // the resolved issue the article was written from, if any (one article per issue)
  sourceIssueId: integer().references(() => issuesTable.id, { onDelete: "set null" }),
  // ARTICLE only — the document it was drafted from, if any (one draft per document)
  sourceDocumentId: integer().references((): AnyPgColumn => knowledgeItemsTable.id, { onDelete: "set null" }),
  // Semantic search index (see src/knowledgeIndex/): a change sets PENDING in the same write, the worker does the rest
  indexStatus: knowledgeIndexStatusEnum().notNull().default(KNOWLEDGE_INDEX_STATUS.PENDING),
  indexPriority: knowledgeIndexPriorityEnum().notNull().default(KNOWLEDGE_INDEX_PRIORITY.HIGH),
  // SHA-256 of the text last embedded: the same text again skips the embedding calls
  indexedHash: varchar({ length: 64 }),
  // attempts since the last success; the worker counts one when it claims the item
  indexAttempts: integer().notNull().default(0),
  // the last failure's reason, shown in the explorer when FAILED
  indexError: text(),
  indexedTimestamp: timestamp({ withTimezone: true }),
  // not before this time: retry backoff, and the lease of a claimed item; null is "as soon as possible"
  nextIndexAttemptTimestamp: timestamp({ withTimezone: true }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updateTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, table => [
  index().on(table.organizationId, table.departmentId),
  index().on(table.folderId),
  index().on(table.sourceIssueId),
  index().on(table.sourceDocumentId),
  index().on(table.transcriptionId),
  index().on(table.projectId),
  check("KnowledgeItems_one_space", sql`${table.departmentId} IS NULL OR ${table.projectId} IS NULL`),
  // the worker's queue: only the PENDING rows, in claim order
  index("KnowledgeItems_index_queue")
    .on(table.indexPriority, table.nextIndexAttemptTimestamp, table.updateTimestamp)
    .where(sql`${table.indexStatus} = 'PENDING'`),
  check(
    "KnowledgeItems_document_fields",
    sql`${table.type} <> 'DOCUMENT' OR (${table.s3Key} IS NOT NULL AND ${table.mimeType} IS NOT NULL AND ${table.size} IS NOT NULL AND ${table.documentStatus} IS NOT NULL)`,
  ),
  check("KnowledgeItems_article_fields", sql`${table.type} <> 'ARTICLE' OR ${table.content} IS NOT NULL`),
  check("KnowledgeItems_website_fields", sql`${table.type} <> 'WEBSITE' OR ${table.url} IS NOT NULL`),
])

export type KnowledgeItemSchema = typeof knowledgeItemsTable.$inferSelect
export type NewKnowledgeItemSchema = typeof knowledgeItemsTable.$inferInsert
