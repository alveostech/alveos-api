import { and, cosineDistance, eq, isNotNull, ne, sql } from "drizzle-orm"
import { issueEmbeddingsTable } from "$schemas"
import { db, transaction } from "$utils/drizzle"
import { embeddingProvider } from "$utils/knowledgeIndex/embeddings"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { recordAiUsage } from "$utils/aiUsage"
import { isOrganizationSuspended } from "$utils/organizationSuspension"

const embeddings = issueEmbeddingsTable

// nearest issues looked at: callers filter them by visibility, then keep a few
const MAX_CANDIDATES = 50
// below this cosine similarity, two issues aren't about the same thing (default, to tune on real content)
export const MIN_SIMILAR_ISSUE_SCORE = 0.5

/** An issue's stored vector, `null` if it isn't indexed yet. */
export const issueVector = async(issueId: number) => {
  const [row] = await db()
    .select({ embedding: embeddings.embedding })
    .from(embeddings)
    .where(and(eq(embeddings.issueId, issueId), eq(embeddings.modelId, embeddingProvider.modelId)))
    .limit(1)
  return row?.embedding ?? null
}

/** The vector of a text, e.g. an issue being written, metered as the user's issue search. */
export const textVector = async(text: string, { organizationId, userId }: { organizationId: number, userId: number }) => {
  // a blocked organization spends no AI: no vector, so no similar issues
  if (await isOrganizationSuspended(organizationId)) {
    return null
  }
  const { vectors: [vector], tokens } = await embeddingProvider.embed([text])
  recordAiUsage({ organizationId, userId, operation: AI_USAGE_OPERATION.ISSUE_SEARCH }, { modelId: embeddingProvider.modelId, inputTokens: tokens })
  return vector ?? null
}

/**
 * The department's issues closest to `vector`, best first, above `minScore`, leaving out `excludeIssueId`.
 * Every issue of the department: the caller keeps those the user may see.
 */
export const findSimilarIssues = async({ vector, departmentId, excludeIssueId, minScore = MIN_SIMILAR_ISSUE_SCORE }: {
  vector: number[]
  departmentId: number
  excludeIssueId?: number
  minScore?: number
}) => {
  const distance = cosineDistance(embeddings.embedding, vector)
  const rows = await transaction(async() => {
    // HNSW + a filter: keep scanning until LIMIT rows pass it (see knowledgeIndex/search.ts)
    await db().execute(sql`SET LOCAL hnsw.iterative_scan = relaxed_order`)
    return db()
      .select({ issueId: embeddings.issueId, distance })
      .from(embeddings)
      .where(and(
        eq(embeddings.departmentId, departmentId),
        eq(embeddings.modelId, embeddingProvider.modelId),
        isNotNull(embeddings.embedding),
        excludeIssueId === undefined ? undefined : ne(embeddings.issueId, excludeIssueId),
      ))
      .orderBy(distance)
      .limit(MAX_CANDIDATES)
  })
  return rows
    .map(({ issueId, distance: rowDistance }) => ({ issueId, score: 1 - Number(rowDistance) }))
    .filter(({ score }) => score >= minScore)
    .sort((a, b) => b.score - a.score)
}
