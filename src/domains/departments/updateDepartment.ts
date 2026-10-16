import { departmentSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"

const departmentsService = service("departments")

/** Renames a department; shared by the route and the MCP tool. */
export const updateDepartment = async({ departmentId, name: rawName }: { departmentId: number, name: string }) => {
  const name = rawName.trim()

  const department = await departmentsService.get(departmentId)
  if (!department) {
    return fail(404, `Department ${departmentId} not found`)
  }

  const [existing] = await departmentsService.list({ where: { organizationId: department.organizationId, name }, limit: 1 })
  if (existing && existing.id !== departmentId) {
    return fail(409, "A department with this name already exists")
  }

  await departmentsService.update(departmentId, { name })

  return ok({ ...department, name })
}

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
      const result = await updateDepartment({ departmentId: req.body.handler.targetDepartmentId, name: req.body.name })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
