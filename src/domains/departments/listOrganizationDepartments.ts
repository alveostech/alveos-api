import { departmentSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"

const departmentsService = service("departments")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list-by-organization",
    config: {
      security: requireRole(
        USER_ROLE.ORGANIZATION_ADMIN,
        USER_ROLE.STAFF_ACCOUNT,
      ),
    },
    schema: {
      tags: ["departments"],
      operationId: "listOrganizationDepartments",
      summary: "Get all departments for an organization",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: {
              targetOrganizationId: { type: "number" },
            },
            required: ["targetOrganizationId"],
          },
        },
        required: ["handler"],
      },
      response: {
        200: {
          type: "array",
          items: departmentSchema,
        },
      },
    },
    handler: async(req, reply) => {
      const { targetOrganizationId } = req.body.handler
      const departments = await departmentsService.list({ where: { organizationId: targetOrganizationId } })
      return reply.send(departments)
    },
  })
}
