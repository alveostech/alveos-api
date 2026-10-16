import { departmentSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"

const departmentsService = service("departments")

/** A department by id; shared by the route and the MCP tool. */
export const getDepartment = async(departmentId: number) => {
  const department = await departmentsService.get(departmentId)
  return department ? ok(department) : fail(404, `Department ${departmentId} not found`)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/get",
    config: {
      security: requireRole(
        USER_ROLE.DEPARTMENT_ADMIN,
        USER_ROLE.STAFF_ACCOUNT,
      ),
    },
    schema: {
      tags: ["departments"],
      operationId: "getDepartment",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: {
              targetDepartmentId: { type: "number" },
            },
            required: ["targetDepartmentId"],
          },
        },
        required: ["handler"],
      },
      summary: "Get department by id",
      response: {
        200: departmentSchema,
        404: {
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
      const result = await getDepartment(req.body.handler.targetDepartmentId)
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
