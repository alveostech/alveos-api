import { issueShareCandidateSchema } from "./schema"
import { findIssueInDepartment, issueHandlerSchema } from "./issues"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const usersService = service("users")
const departmentsService = service("departments")
const issueSharesService = service("issueShares")

// The picker searches this list in the browser: one page is enough at MVP sizes
const MAX_CANDIDATES = 200

/**
 * Who an issue can be shared with: unblocked people of its organization, outside its department,
 * who don't have it yet. Members can't list the organization, hence a route of its own.
 * Shared by the route and the MCP tool.
 */
export const listIssueShareCandidates = async({ departmentId, issueId }: { departmentId: number, issueId: number }) => {
  if (!(await findIssueInDepartment(departmentId, issueId))) {
    return fail(404, `Issue ${issueId} not found`)
  }
  const { organizationId } = await departmentsService.getOrFail(departmentId)
  const shares = await issueSharesService.list({ where: { issueId }, columns: { userId: true } })

  return ok(await usersService.list({
    where: {
      organizationUsers: { organizationId, blocked: false },
      NOT: { organizationUsers: { departmentUsers: { departmentId } } },
      ...(shares.length > 0 ? { id: { notIn: shares.map(share => share.userId) } } : {}),
    },
    columns: { id: true, name: true, avatarColor: true, email: true },
    orderBy: { name: "asc" },
    limit: MAX_CANDIDATES,
  }))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/shares/candidates",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issues"],
      operationId: "listIssueShareCandidates",
      summary: "List who an issue can be shared with",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
        },
        required: ["handler", "issueId"],
      },
      response: {
        200: { type: "array", items: issueShareCandidateSchema },
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, issueId } = req.body
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(handler)
      if (!departmentId) {
        return reply.status(404).send({ message: `Issue ${issueId} not found` })
      }
      const result = await listIssueShareCandidates({ departmentId, issueId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
