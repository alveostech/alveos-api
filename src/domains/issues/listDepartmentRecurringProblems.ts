import { messageSchema } from "$domains/issueStatuses/statuses"
import { readableSpaces } from "$domains/knowledge/space"
import { closestKnowledgeItem } from "$domains/knowledge/ranking"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { issueVisibleTo } from "$utils/auth/issueVisibility"
import service from "$utils/service"
import { groupIssuesByMeaning } from "$utils/issueIndex/cluster"

const issuesService = service("issues")
const departmentsService = service("departments")

const PERIOD_DAYS = 7
// a problem shows from this many issues in the period
const MIN_OCCURRENCES = 2
const MAX_PROBLEMS = 5

/**
 * The problems that came back in the department in the last week: its issues grouped by meaning, each
 * group named after its first issue, the most frequent first. Each says whether a knowledge article the
 * user can read covers it, so the team sees what's worth writing down.
 */
export const listDepartmentRecurringProblems = async({ departmentId, userId, now = new Date() }: {
  departmentId: number
  userId: number
  now?: Date
}) => {
  const department = await departmentsService.get(departmentId)
  if (!department) {
    return null
  }

  const since = new Date(now.getTime() - PERIOD_DAYS * 24 * 60 * 60 * 1000)
  const issues = await issuesService.list({
    where: { departmentId, openedAt: { gte: since }, ...issueVisibleTo(userId) },
    columns: { id: true, title: true, openedAt: true },
    orderBy: { openedAt: "asc", id: "asc" },
  })
  if (issues.length < MIN_OCCURRENCES) {
    return []
  }

  const recurring = (await groupIssuesByMeaning(issues))
    .filter(group => group.issues.length >= MIN_OCCURRENCES)
    .slice(0, MAX_PROBLEMS)

  const spaces = await readableSpaces(userId, department.organizationId)

  return Promise.all(recurring.map(async({ first, vector, issues: grouped }) => {
    const article = await closestKnowledgeItem({ vector, spaces })
    return {
      id: first.id,
      title: first.title,
      occurrences: grouped.length,
      issueIds: grouped.map(({ id }) => id),
      // the closest readable knowledge item, if any covers it
      article: article
        ? { id: article.id, type: article.type, title: article.title, departmentId: article.departmentId, projectId: article.projectId, folderId: article.folderId, url: article.url }
        : null,
    }
  }))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/recurring-problems",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issues"],
      operationId: "listDepartmentRecurringProblems",
      summary: "The problems that came back in a department in the last week (its issues grouped by meaning), and whether an article covers each",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetDepartmentId: { type: "number" } },
            required: ["targetDepartmentId"],
          },
        },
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
                  // the problem's first issue, which names it
                  id: { type: "number" },
                  title: { type: "string" },
                  occurrences: { type: "number" },
                  issueIds: { type: "array", items: { type: "number" } },
                  // anyOf, not type: [object, null]: the SDK generator keeps the null only this way
                  article: {
                    anyOf: [
                      {
                        type: "object",
                        properties: {
                          id: { type: "number" },
                          type: { type: "string", enum: ["ARTICLE", "DOCUMENT", "WEBSITE"] },
                          title: { type: "string" },
                          departmentId: { type: ["number", "null"] },
                          projectId: { type: ["number", "null"] },
                          folderId: { type: ["number", "null"] },
                          url: { type: ["string", "null"] },
                        },
                        required: ["id", "type", "title", "departmentId", "projectId", "folderId", "url"],
                      },
                      { type: "null" },
                    ],
                  },
                },
                required: ["id", "title", "occurrences", "issueIds", "article"],
              },
            },
          },
          required: ["items"],
        },
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { targetDepartmentId } = req.body.handler
      const items = await listDepartmentRecurringProblems({ departmentId: targetDepartmentId, userId: req.user?.id ?? 0 })
      if (!items) {
        return reply.status(404).send({ message: `Department ${targetDepartmentId} not found` })
      }
      return reply.send({ items })
    },
  })
}
