import { sql } from "drizzle-orm"
import { check, index, integer, pgEnum, pgTable, serial, text, timestamp, varchar } from "drizzle-orm/pg-core"
import { organizationsTable } from "./OrganizationsTable"
import { departmentsTable } from "./DepartmentsTable"
import { knowledgeFoldersTable } from "./KnowledgeFoldersTable"
import { usersTable } from "./UsersTable"
import { KNOWLEDGE_DOCUMENT_STATUS, KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"

export const knowledgeItemTypeEnum = pgEnum("KNOWLEDGE_ITEM_TYPE", [
  KNOWLEDGE_ITEM_TYPE.ARTICLE,
  KNOWLEDGE_ITEM_TYPE.DOCUMENT,
  KNOWLEDGE_ITEM_TYPE.WEBSITE,
])

export const knowledgeDocumentStatusEnum = pgEnum("KNOWLEDGE_DOCUMENT_STATUS", [
  KNOWLEDGE_DOCUMENT_STATUS.PENDING,
  KNOWLEDGE_DOCUMENT_STATUS.READY,
])

// One table for every item type: type-specific columns are nullable and required by the checks below
export const knowledgeItemsTable = pgTable("KnowledgeItems", {
  id: serial().primaryKey(),
  organizationId: integer().notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  departmentId: integer().references(() => departmentsTable.id, { onDelete: "cascade" }),
  // null for an item at the root of its space
  folderId: integer().references(() => knowledgeFoldersTable.id, { onDelete: "cascade" }),
  type: knowledgeItemTypeEnum().notNull(),
  title: varchar({ length: 255 }).notNull(),
  authorId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  // DOCUMENT only — the file lives in the knowledgeDocuments bucket at s3Key
  s3Key: varchar({ length: 1024 }).unique(),
  mimeType: varchar({ length: 255 }),
  size: integer(),
  documentStatus: knowledgeDocumentStatusEnum(),
  // ARTICLE only — Markdown source
  content: text(),
  // WEBSITE only — an http(s) URL
  url: varchar({ length: 2048 }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updateTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, table => [
  index().on(table.organizationId, table.departmentId),
  index().on(table.folderId),
  check(
    "KnowledgeItems_document_fields",
    sql`${table.type} <> 'DOCUMENT' OR (${table.s3Key} IS NOT NULL AND ${table.mimeType} IS NOT NULL AND ${table.size} IS NOT NULL AND ${table.documentStatus} IS NOT NULL)`,
  ),
  check("KnowledgeItems_article_fields", sql`${table.type} <> 'ARTICLE' OR ${table.content} IS NOT NULL`),
  check("KnowledgeItems_website_fields", sql`${table.type} <> 'WEBSITE' OR ${table.url} IS NOT NULL`),
])

export type KnowledgeItemSchema = typeof knowledgeItemsTable.$inferSelect
export type NewKnowledgeItemSchema = typeof knowledgeItemsTable.$inferInsert
