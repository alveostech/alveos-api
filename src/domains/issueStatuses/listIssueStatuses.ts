import { issueStatusListItemSchema } from "./schema"
import { departmentHandlerSchema, listStatuses } from "./statuses"
import { countIssuesBy } from "$domains/issues/issues"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"

/** A department's statuses, in board order, with how many issues use each; shared by the route and the MCP tool. */
export const listIssueStatuses = async({ departmentId }: { departmentId: number }) => {
  const [statuses, counts] = await Promise.all([listStatuses(departmentId), countIssuesBy("statusId", departmentId)])
  return statuses.map(status => ({ ...status, issueCount: counts.get(status.id) ?? 0 }))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issueStatuses"],
      operationId: "listIssueStatuses",
      summary: "List a department's issue statuses, in board order",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
        },
        required: ["handler"],
      },
      response: {
        200: { type: "array", items: issueStatusListItemSchema },
      },
    },
    handler: async(req, reply) => {
      return reply.send(await listIssueStatuses({ departmentId: req.body.handler.targetDepartmentId }))
    },
  })
}
