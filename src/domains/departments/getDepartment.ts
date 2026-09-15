import { departmentSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"

const departmentsService = service("departments")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/get",
    config: {
      security: requireRole(
        USER_ROLE.DEPARTMENT_MEMBER,
        USER_ROLE.STAFF_ACCOUNT,
        USER_ROLE.ORGANIZATION_ADMIN,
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
      const { targetDepartmentId } = req.body.handler
      const department = await departmentsService.get(targetDepartmentId)

      if (!department) {
        reply.status(404).send({ message: `Department ${targetDepartmentId} not found` })
        return
      }

      return reply.send(department)
    },
  })
}
