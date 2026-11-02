import { issueHandlerSchema } from "./issues"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { knowledgeItemSearchResultSchema } from "$domains/knowledge/schema"
import { readableDepartmentIds } from "$domains/knowledge/space"
import { groupChunkMatches, loadMatchedItems, readableSpacesWhere } from "$domains/knowledge/ranking"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"
import { findNearestChunks } from "$utils/knowledgeIndex/search"

const issuesService = service("issues")
const departmentsService = service("departments")
const organizationUsersService = service("organizationUsers")

// the issue's text embedded as the question: its title and the start of its description
const MAX_QUERY_LENGTH = 2000
const MAX_RELATED_ITEMS = 5

/**
 * The knowledge items closest in meaning to an issue (its title and description), best first, each
 * with its matching passages. Only from the spaces the *viewer* reads in the issue's organization:
 * someone who sees the issue through a share or a project doesn't see the department's knowledge
 * unless they belong to it. Empty if the text can't be embedded (e.g. Bedrock unavailable).
 */
export const listIssueRelatedKnowledge = async({ departmentId, issueId, userId }: { departmentId: number, issueId: number, userId: number }) => {
  const [issue] = await issuesService.list({
    where: { id: issueId, departmentId },
    columns: { title: true, description: true },
    limit: 1,
  })
  if (!issue) {
    return fail(404, `Issue ${issueId} not found`)
  }

  const department = await departmentsService.getOrFail(departmentId)
  const organizationId = department.organizationId
  const [membership] = await organizationUsersService.list({ where: { userId, organizationId, blocked: false }, limit: 1 })
  if (!membership) {
    return ok({ items: [] })
  }

  const departmentIds = await readableDepartmentIds(userId, organizationId)
  const query = `${issue.title}\n\n${issue.description}`.slice(0, MAX_QUERY_LENGTH)
  const chunks = await findNearestChunks({ query, userId, organizationId, departmentIds }).catch((error: unknown) => {
    console.error(`Related knowledge for issue ${issueId} failed`, error)
    return []
  })

  const items = await loadMatchedItems(groupChunkMatches(chunks), readableSpacesWhere(organizationId, departmentIds))
  return ok({ items: items.slice(0, MAX_RELATED_ITEMS) })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/related-knowledge",
    // whoever sees the issue; what they see of the knowledge base still depends on their own spaces
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.ISSUE_SHARED, USER_ROLE.PROJECT_ISSUE) },
    schema: {
      tags: ["issues"],
      operationId: "listIssueRelatedKnowledge",
      summary: "The knowledge base articles and documents closest in meaning to an issue, with their matching passages",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
        },
        required: ["handler", "issueId"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            items: { type: "array", items: knowledgeItemSearchResultSchema },
          },
          required: ["items"],
        },
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(req.body.handler)
      if (!departmentId || !req.user) {
        return reply.status(404).send({ message: `Issue ${req.body.issueId} not found` })
      }
      const result = await listIssueRelatedKnowledge({ departmentId, issueId: req.body.issueId, userId: req.user.id })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
