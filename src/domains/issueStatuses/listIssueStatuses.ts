import { issueStatusSchema } from "./schema"
import { departmentHandlerSchema, listStatuses } from "./statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"

/** A department's statuses, in board order; shared by the route and the MCP tool. */
export const listIssueStatuses = ({ departmentId }: { departmentId: number }) => listStatuses(departmentId)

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
        200: { type: "array", items: issueStatusSchema },
      },
    },
    handler: async(req, reply) => {
      return reply.send(await listIssueStatuses({ departmentId: req.body.handler.targetDepartmentId }))
    },
  })
}
