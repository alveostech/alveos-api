import { projectHandlerSchema } from "./projects"
import { projectKnowledgeItemSchema, projectReadableKnowledge, withDepartments } from "./knowledge"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { withAuthor } from "$domains/knowledge/items"
import { closestKnowledgeItem, groupChunkMatches } from "$domains/knowledge/ranking"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import { issueVisibleTo } from "$utils/auth/issueVisibility"
import { groupIssuesByMeaning, issueVectors } from "$utils/issueIndex/cluster"
import { findNearestChunks } from "$utils/knowledgeIndex/search"
import service from "$utils/service"

const issuesService = service("issues")
const knowledgeItemsService = service("knowledgeItems")
const projectKnowledgeItemsService = service("projectKnowledgeItems")

const PERIOD_DAYS = 30
// recent issues whose knowledge is looked for
const MAX_RECENT_ISSUES = 20
const MAX_SUGGESTIONS = 3
// closed issues solved the same way, from this many, deserve an article
const MIN_CLOSED_ISSUES = 2

/**
 * What a project's knowledge is missing, from its last 30 days of issues the user may see:
 * - `link`: published items the user reads, close to the project's recent issues, not linked yet;
 * - `draft`: closed issues solved the same way that no item covers, worth an article (from `issueId`).
 */
export const listProjectKnowledgeSuggestions = async({ projectId, userId, now = new Date() }: { projectId: number, userId: number, now?: Date }) => {
  const readable = await projectReadableKnowledge(projectId, userId)
  if (!readable) {
    return fail(404, `Project ${projectId} not found`)
  }
  const { project, departmentIds } = readable
  const organizationId = project.organizationId

  const since = new Date(now.getTime() - PERIOD_DAYS * 24 * 60 * 60 * 1000)
  const issues = await issuesService.list({
    where: { projectId, openedAt: { gte: since }, ...issueVisibleTo(userId) },
    columns: { id: true, title: true, closedAt: true },
    orderBy: { openedAt: "desc", id: "desc" },
  })

  // link: the items closest to any recent issue, each scored by its best match
  const linked = new Set((await projectKnowledgeItemsService.list({ where: { projectId }, columns: { itemId: true } })).map(({ itemId }) => itemId))
  const vectors = [...(await issueVectors(issues.slice(0, MAX_RECENT_ISSUES).map(({ id }) => id))).values()]
  const best = new Map<number, number>()
  for (const vector of vectors) {
    const chunks = await findNearestChunks({ vector, organizationId, departmentIds }).catch(() => [])
    for (const [itemId, { score }] of groupChunkMatches(chunks)) {
      if (!linked.has(itemId)) {
        best.set(itemId, Math.max(best.get(itemId) ?? 0, score))
      }
    }
  }
  const candidates = best.size === 0
    ? []
    : await knowledgeItemsService.list({ where: { id: { in: [...best.keys()] }, ...readable.where }, with: withAuthor })
  candidates.sort((a, b) => (best.get(b.id) ?? 0) - (best.get(a.id) ?? 0))
  const links = (await withDepartments(candidates.slice(0, MAX_SUGGESTIONS))).map(({ item, department }) => ({
    kind: "link" as const,
    topic: item.title,
    item,
    department,
    closedIssues: null,
    issueId: null,
  }))

  // draft: groups of closed issues no readable item covers
  const groups = (await groupIssuesByMeaning(issues.filter(({ closedAt }) => closedAt !== null)))
    .filter(group => group.issues.length >= MIN_CLOSED_ISSUES)
  const drafts = []
  for (const group of groups) {
    if (drafts.length >= MAX_SUGGESTIONS) {
      break
    }
    if (!await closestKnowledgeItem({ vector: group.vector, organizationId, departmentIds })) {
      drafts.push({ kind: "draft" as const, topic: group.first.title, item: null, department: null, closedIssues: group.issues.length, issueId: group.first.id })
    }
  }

  return ok({ items: [...drafts, ...links] })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/knowledge/suggestions",
    config: { security: requireRole(USER_ROLE.PROJECT_ADMIN) },
    schema: {
      tags: ["projects"],
      operationId: "listProjectKnowledgeSuggestions",
      summary: "Knowledge to link or write for a project, from its last 30 days of issues",
      body: {
        type: "object",
        properties: { handler: projectHandlerSchema },
        required: ["handler"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  kind: { type: "string", enum: ["link", "draft"] },
                  // the item's title (link), or the first issue's (draft)
                  topic: { type: "string" },
                  // link only
                  item: { anyOf: [projectKnowledgeItemSchema.properties.item, { type: "null" }] },
                  department: projectKnowledgeItemSchema.properties.department,
                  // draft only: how many closed issues, and the one to write the article from
                  closedIssues: { type: ["number", "null"] },
                  issueId: { type: ["number", "null"] },
                },
                required: ["kind", "topic", "item", "department", "closedIssues", "issueId"],
              },
            },
          },
          required: ["items"],
        },
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await listProjectKnowledgeSuggestions({ projectId: req.body.handler.targetProjectId, userId: req.user?.id ?? 0 })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
