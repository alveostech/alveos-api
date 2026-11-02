import { index, integer, pgTable, timestamp, varchar, vector } from "drizzle-orm/pg-core"
import { departmentsTable } from "./DepartmentsTable"
import { issuesTable } from "./IssuesTable"
import { KNOWLEDGE_EMBEDDING_DIMENSIONS } from "$types/knowledge"

// One vector per issue (its title and the start of its description), for similar issues, duplicates and
// recurring problems. Kept in step by the issue indexing worker, from the issue's updateTimestamp
export const issueEmbeddingsTable = pgTable("IssueEmbeddings", {
  issueId: integer().primaryKey().references(() => issuesTable.id, { onDelete: "cascade" }),
  // copied from the issue, so a search stays in one department without joining it (an issue can change department)
  departmentId: integer().notNull().references(() => departmentsTable.id, { onDelete: "cascade" }),
  // null until the first embedding succeeds
  embedding: vector({ dimensions: KNOWLEDGE_EMBEDDING_DIMENSIONS }),
  modelId: varchar({ length: 255 }),
  // SHA-256 of the embedded text (with the model): the same text again skips the embedding call
  textHash: varchar({ length: 64 }),
  // the issue's updateTimestamp this row reflects: a later one means the issue changed since
  sourceUpdateTimestamp: timestamp({ withTimezone: true }).notNull(),
  // retry backoff after a failure; null is "as soon as it's due"
  nextAttemptTimestamp: timestamp({ withTimezone: true }),
  attempts: integer().notNull().default(0),
}, table => [
  index().on(table.departmentId),
  index("IssueEmbeddings_embedding_hnsw").using("hnsw", table.embedding.op("vector_cosine_ops")),
])

export type IssueEmbeddingSchema = typeof issueEmbeddingsTable.$inferSelect
