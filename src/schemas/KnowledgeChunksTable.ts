import { index, integer, pgTable, serial, text, unique, varchar, vector } from "drizzle-orm/pg-core"
import { organizationsTable } from "./OrganizationsTable"
import { departmentsTable } from "./DepartmentsTable"
import { knowledgeItemsTable } from "./KnowledgeItemsTable"
import { projectsTable } from "./ProjectsTable"
import { KNOWLEDGE_EMBEDDING_DIMENSIONS } from "$types/knowledge"

// A passage of a knowledge item and its embedding, for semantic search. Swapped all at once when the item is re-indexed
export const knowledgeChunksTable = pgTable("KnowledgeChunks", {
  id: serial().primaryKey(),
  itemId: integer().notNull().references(() => knowledgeItemsTable.id, { onDelete: "cascade" }),
  // copied from the item, so search filters by space without joining it
  organizationId: integer().notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  departmentId: integer().references(() => departmentsTable.id, { onDelete: "cascade" }),
  projectId: integer().references(() => projectsTable.id, { onDelete: "cascade" }),
  // 0-based order within the item
  position: integer().notNull(),
  // the heading path the passage sits under (e.g. "Travel policy › Reimbursements"), null before the first heading
  headingPath: text(),
  // the original passage, for snippets; the embedded text also had the item title and heading path in front
  text: text().notNull(),
  embedding: vector({ dimensions: KNOWLEDGE_EMBEDDING_DIMENSIONS }).notNull(),
  // e.g. "amazon.titan-embed-text-v2:0:1024": vectors from different models can't be compared
  modelId: varchar({ length: 255 }).notNull(),
}, table => [
  unique().on(table.itemId, table.position),
  index().on(table.organizationId, table.departmentId),
  index().on(table.projectId),
  // approximate nearest neighbours by cosine distance (vectors are stored normalized)
  index("KnowledgeChunks_embedding_hnsw").using("hnsw", table.embedding.op("vector_cosine_ops")),
])

export type KnowledgeChunkSchema = typeof knowledgeChunksTable.$inferSelect
export type NewKnowledgeChunkSchema = typeof knowledgeChunksTable.$inferInsert
