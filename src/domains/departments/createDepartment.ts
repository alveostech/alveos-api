import { departmentSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"

const departmentsService = service("departments")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/create",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["departments"],
      operationId: "createDepartment",
      summary: "Create a department in an organization",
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
          // at least one non-whitespace character
          name: { type: "string", maxLength: 255, pattern: "\\S" },
        },
        required: ["handler", "name"],
      },
      response: {
        200: departmentSchema,
        409: {
          type: "object",
          properties: {
            message: { type: "string" },
          },
          required: ["message"],
          additionalProperties: false,
        },
      },
    },
    handler: async(req, reply) => {
      const { targetOrganizationId } = req.body.handler
      const name = req.body.name.trim()

      const [existing] = await departmentsService.list({ where: { organizationId: targetOrganizationId, name }, limit: 1 })
      if (existing) {
        return reply.status(409).send({ message: "A department with this name already exists" })
      }

      const department = await departmentsService.insert({ organizationId: targetOrganizationId, name })

      return reply.send(department)
    },
  })
}
