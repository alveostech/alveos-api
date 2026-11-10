import { and, cosineDistance, eq, inArray, isNull, or, sql } from "drizzle-orm"
import { knowledgeChunksTable } from "$schemas"
import { db, transaction } from "$utils/drizzle"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { recordAiUsage } from "$utils/aiUsage"
import { isOrganizationSuspended } from "$utils/organizationSuspension"
import { embeddingProvider } from "./embeddings"
import type { ReadableSpaces } from "$domains/knowledge/space"

const chunks = knowledgeChunksTable

// nearest chunks looked at per search: enough for a few pages of items, each with several passages
const MAX_CHUNKS = 200
// below this cosine similarity a chunk isn't a match (default, to tune on real content)
export const MIN_SEMANTIC_SCORE = 0.3

/** Embeds a search's question, metered as the user's knowledge search. */
const embedQuery = async(query: string, { organizationId, userId }: { organizationId: number, userId: number | null }) => {
  // a blocked organization spends no AI: no vector, so no matches
  if (await isOrganizationSuspended(organizationId)) {
    return undefined
  }
  const { vectors: [vector], tokens } = await embeddingProvider.embed([query])
  recordAiUsage({ organizationId, userId, operation: AI_USAGE_OPERATION.KNOWLEDGE_SEARCH }, { modelId: embeddingProvider.modelId, inputTokens: tokens })
  return vector
}

export type ChunkMatch = {
  itemId: number
  headingPath: string | null
  text: string
  /** cosine similarity, 1 is the same meaning */
  score: number
}

/**
 * The chunks closest in meaning to `query` (or to an already embedded `vector`), best first, in the
 * readable `spaces` only (computed by the caller from the session, never taken from the client), and only
 * vectors from the current model. Throws if the query can't be embedded (e.g. Bedrock unavailable).
 */
export const findNearestChunks = async({ spaces, ...target }: {
  spaces: ReadableSpaces
} & ({ query: string, userId: number | null } | { vector: number[] })): Promise<ChunkMatch[]> => {
  const { organizationId, departmentIds, projectIds } = spaces
  const vector = "vector" in target ? target.vector : await embedQuery(target.query, { organizationId, userId: target.userId })
  if (!vector) {
    return []
  }
  const distance = cosineDistance(chunks.embedding, vector)

  const rows = await transaction(async() => {
    // HNSW + a filter: keep scanning the index until LIMIT rows pass the filter (pgvector 0.8), instead
    // of filtering the first ef_search candidates and returning too few when the space is a small part
    await db().execute(sql`SET LOCAL hnsw.iterative_scan = relaxed_order`)
    await db().execute(sql`SET LOCAL hnsw.ef_search = 100`)
    return db()
      .select({ itemId: chunks.itemId, headingPath: chunks.headingPath, text: chunks.text, distance })
      .from(chunks)
      .where(and(
        eq(chunks.organizationId, organizationId),
        // a row has at most one of the two set: both null is the organization's space
        or(isNull(chunks.departmentId), inArray(chunks.departmentId, departmentIds)),
        or(isNull(chunks.projectId), inArray(chunks.projectId, projectIds)),
        eq(chunks.modelId, embeddingProvider.modelId),
      ))
      .orderBy(distance)
      .limit(MAX_CHUNKS)
  })

  return rows
    .map(({ distance: rowDistance, ...row }) => ({ ...row, score: 1 - Number(rowDistance) }))
    .filter(({ score }) => score >= MIN_SEMANTIC_SCORE)
    // relaxed_order may return rows slightly out of order
    .sort((a, b) => b.score - a.score)
}
