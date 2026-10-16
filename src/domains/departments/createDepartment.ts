import { departmentSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"

const departmentsService = service("departments")

/** Creates a department in `organizationId`; shared by the route and the MCP tool. */
export const createDepartment = async({ organizationId, name: rawName }: { organizationId: number, name: string }) => {
  const name = rawName.trim()

  const [existing] = await departmentsService.list({ where: { organizationId, name }, limit: 1 })
  if (existing) {
    return fail(409, "A department with this name already exists")
  }

  return ok(await departmentsService.insert({ organizationId, name }))
}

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
      const result = await createDepartment({ organizationId: req.body.handler.targetOrganizationId, name: req.body.name })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
