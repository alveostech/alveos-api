import { customFieldSchema } from "./schema"
import { listFields } from "./customFields"
import { departmentHandlerSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"

/** A department's custom fields, archived ones included; shared by the route and the MCP tool. */
export const listCustomFields = ({ departmentId }: { departmentId: number }) => listFields(departmentId)

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["customFields"],
      operationId: "listCustomFields",
      summary: "List a department's custom fields, archived ones included",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
        },
        required: ["handler"],
      },
      response: {
        200: { type: "array", items: customFieldSchema },
      },
    },
    handler: async(req, reply) => reply.send(await listCustomFields({ departmentId: req.body.handler.targetDepartmentId })),
  })
}
