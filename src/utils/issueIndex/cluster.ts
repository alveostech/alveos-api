import { inArray } from "drizzle-orm"
import { issueEmbeddingsTable } from "$schemas"
import { db } from "$utils/drizzle"
import { embeddingProvider } from "$utils/knowledgeIndex/embeddings"

// two issues this close are about the same problem (default, to tune on real content)
const SAME_PROBLEM_SCORE = 0.6

// vectors are stored normalized: their cosine similarity is their dot product
const similarity = (a: number[], b: number[]) => a.reduce((sum, value, i) => sum + value * (b[i] ?? 0), 0)

/** The current model's vectors of the given issues; issues not indexed yet are missing. */
export const issueVectors = async(issueIds: number[]) => {
  if (issueIds.length === 0) {
    return new Map<number, number[]>()
  }
  const rows = await db()
    .select({ issueId: issueEmbeddingsTable.issueId, embedding: issueEmbeddingsTable.embedding, modelId: issueEmbeddingsTable.modelId })
    .from(issueEmbeddingsTable)
    .where(inArray(issueEmbeddingsTable.issueId, issueIds))
  return new Map(rows.flatMap(({ issueId, embedding, modelId }) =>
    embedding !== null && modelId === embeddingProvider.modelId ? [[issueId, embedding] as const] : []))
}

/**
 * Issues grouped by meaning, in their order: each joins the first group whose first issue it's close to,
 * or starts one. Issues without a vector are left out. The biggest groups first.
 */
export const groupIssuesByMeaning = async<T extends { id: number }>(issues: T[]) => {
  const vectors = await issueVectors(issues.map(({ id }) => id))
  const groups: { first: T, vector: number[], issues: T[] }[] = []
  for (const issue of issues) {
    const vector = vectors.get(issue.id)
    if (!vector) {
      continue
    }
    const group = groups.find(candidate => similarity(candidate.vector, vector) >= SAME_PROBLEM_SCORE)
    if (group) {
      group.issues.push(issue)
    } else {
      groups.push({ first: issue, vector, issues: [issue] })
    }
  }
  return groups.sort((a, b) => b.issues.length - a.issues.length)
}
