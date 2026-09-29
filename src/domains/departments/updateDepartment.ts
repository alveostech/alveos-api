import { departmentSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"

const departmentsService = service("departments")

const messageSchema = {
  type: "object",
  properties: {
    message: { type: "string" },
  },
  required: ["message"],
  additionalProperties: false,
} as const

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/update",
    // department admins can rename their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["departments"],
      operationId: "updateDepartment",
      summary: "Rename a department",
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
          // at least one non-whitespace character
          name: { type: "string", maxLength: 255, pattern: "\\S" },
        },
        required: ["handler", "name"],
      },
      response: {
        200: departmentSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { targetDepartmentId: departmentId } = req.body.handler
      const name = req.body.name.trim()

      const department = await departmentsService.get(departmentId)
      if (!department) {
        return reply.status(404).send({ message: `Department ${departmentId} not found` })
      }

      const [existing] = await departmentsService.list({ where: { organizationId: department.organizationId, name }, limit: 1 })
      if (existing && existing.id !== departmentId) {
        return reply.status(409).send({ message: "A department with this name already exists" })
      }

      await departmentsService.update(departmentId, { name })

      return reply.send({ ...department, name })
    },
  })
}
