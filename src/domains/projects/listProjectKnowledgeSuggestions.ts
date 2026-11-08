import { projectHandlerSchema } from "./projects"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { closestKnowledgeItem } from "$domains/knowledge/ranking"
import { readableSpaces } from "$domains/knowledge/space"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import { issueVisibleTo } from "$utils/auth/issueVisibility"
import { groupIssuesByMeaning } from "$utils/issueIndex/cluster"
import service from "$utils/service"

const issuesService = service("issues")
const projectsService = service("projects")

const PERIOD_DAYS = 30
const MAX_SUGGESTIONS = 3
// closed issues solved the same way, from this many, deserve an article
const MIN_CLOSED_ISSUES = 2

/**
 * Articles worth writing in a project's space, from its last 30 days of issues the user may see: closed
 * issues solved the same way that no item the user reads covers yet, each with the issue to write it from.
 */
export const listProjectKnowledgeSuggestions = async({ projectId, userId, now = new Date() }: { projectId: number, userId: number, now?: Date }) => {
  const project = await projectsService.get(projectId)
  if (!project) {
    return fail(404, `Project ${projectId} not found`)
  }
  const spaces = await readableSpaces(userId, project.organizationId)

  const since = new Date(now.getTime() - PERIOD_DAYS * 24 * 60 * 60 * 1000)
  const issues = await issuesService.list({
    where: { projectId, openedAt: { gte: since }, closedAt: { isNotNull: true }, ...issueVisibleTo(userId) },
    columns: { id: true, title: true, closedAt: true },
    orderBy: { openedAt: "desc", id: "desc" },
  })

  const groups = (await groupIssuesByMeaning(issues)).filter(group => group.issues.length >= MIN_CLOSED_ISSUES)
  const items = []
  for (const group of groups) {
    if (items.length >= MAX_SUGGESTIONS) {
      break
    }
    if (!await closestKnowledgeItem({ vector: group.vector, spaces })) {
      items.push({ topic: group.first.title, closedIssues: group.issues.length, issueId: group.first.id })
    }
  }

  return ok({ items })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/knowledge/suggestions",
    // those who write the project's space: archived projects get none
    config: { security: requireRole(USER_ROLE.PROJECT_ACTIVE_MEMBER) },
    schema: {
      tags: ["projects"],
      operationId: "listProjectKnowledgeSuggestions",
      summary: "Articles to write in a project's knowledge space, from its last 30 days of closed issues",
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
                  // the first issue's title
                  topic: { type: "string" },
                  // how many closed issues, and the one to write the article from
                  closedIssues: { type: "number" },
                  issueId: { type: "number" },
                },
                required: ["topic", "closedIssues", "issueId"],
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
