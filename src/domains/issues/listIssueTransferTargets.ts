import { issueTransferTargetSchema } from "./schema"
import { findIssueInDepartment, issueHandlerSchema } from "./issues"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const departmentsService = service("departments")

/**
 * Where an issue can move: its organization's other departments, with their active types. Members
 * can't read another department's types, hence a route of its own. Shared by the route and the MCP tool.
 */
export const listIssueTransferTargets = async({ departmentId, issueId }: { departmentId: number, issueId: number }) => {
  if (!(await findIssueInDepartment(departmentId, issueId))) {
    return fail(404, `Issue ${issueId} not found`)
  }
  const { organizationId } = await departmentsService.getOrFail(departmentId)
  const departments = await departmentsService.list({
    where: { organizationId, id: { ne: departmentId } },
    columns: { id: true, name: true },
    orderBy: { name: "asc" },
    with: {
      issueTypes: {
        where: { archived: false },
        columns: { id: true, name: true, color: true },
        orderBy: { position: "asc" },
      },
    },
  })
  return ok(departments.filter(department => department.issueTypes.length > 0))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/transfer/targets",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issues"],
      operationId: "listIssueTransferTargets",
      summary: "List the departments an issue can move to, with their types",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
        },
        required: ["handler", "issueId"],
      },
      response: {
        200: { type: "array", items: issueTransferTargetSchema },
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
      const result = await listIssueTransferTargets({ departmentId, issueId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
