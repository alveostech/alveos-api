import { hasDepartmentAccess } from "$utils/auth/securityHook"
import { issueVisibleTo } from "$utils/auth/issueVisibility"
import service from "$utils/service"
import { findSimilarIssues } from "$utils/issueIndex/search"

const issuesService = service("issues")

const MAX_SIMILAR_ISSUES = 5

/** A similar issue as listed: enough to recognize it and see whether it was solved. */
export const similarIssueSchema = {
  type: "object",
  properties: {
    id: { type: "number" },
    // the department's prefix and the issue's number, e.g. "SUP-12"
    key: { type: "string" },
    title: { type: "string" },
    status: {
      type: "object",
      properties: {
        name: { type: "string" },
        kind: { type: "string", enum: ["OPEN", "WAITING", "DONE"] },
      },
      required: ["name", "kind"],
    },
    closedAt: { type: ["string", "null"], format: "date-time" },
    score: { type: "number" },
  },
  required: ["id", "key", "title", "status", "closedAt", "score"],
} as const

export const similarIssuesResponseSchema = {
  type: "object",
  properties: {
    items: { type: "array", items: similarIssueSchema },
  },
  required: ["items"],
} as const

/**
 * The department's issues closest to `vector` that the user may see, best first. Only for those who
 * reach the department itself: someone who sees one issue through a share or a project gets none.
 */
export const similarIssuesFor = async({ vector, departmentId, userId, excludeIssueId }: {
  vector: number[] | null
  departmentId: number
  userId: number
  excludeIssueId?: number
}) => {
  if (!vector || !await hasDepartmentAccess(userId, departmentId)) {
    return []
  }
  const candidates = await findSimilarIssues({ vector, departmentId, excludeIssueId })
  if (candidates.length === 0) {
    return []
  }

  const scores = new Map(candidates.map(({ issueId, score }) => [issueId, score]))
  const visible = await issuesService.list({
    where: { id: { in: [...scores.keys()] }, departmentId, ...issueVisibleTo(userId) },
    columns: { id: true, number: true, title: true, closedAt: true },
    with: {
      status: { columns: { name: true, kind: true } },
      department: { columns: { issuePrefix: true } },
    },
  })

  return visible
    .map(({ id, number, title, closedAt, status, department }) => ({
      id,
      key: `${department.issuePrefix}-${number}`,
      title,
      status: { name: status.name, kind: status.kind },
      closedAt: closedAt?.toISOString() ?? null,
      score: Math.round((scores.get(id) ?? 0) * 1000) / 1000,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_SIMILAR_ISSUES)
}
