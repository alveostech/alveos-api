import { departmentSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"
import type { DepartmentSchema } from "$schemas"

const departmentsService = service("departments")

type DepartmentChanges = Partial<Pick<DepartmentSchema, "name" | "issuePrefix" | "autoCloseEnabled" | "autoCloseDays">>

/** Changes a department's name and issue settings (only the ones given); shared by the route and the MCP tool. */
export const updateDepartment = async({ departmentId, ...rawChanges }: { departmentId: number } & DepartmentChanges) => {
  const changes: DepartmentChanges = {
    ...rawChanges,
    name: rawChanges.name?.trim(),
    issuePrefix: rawChanges.issuePrefix?.toUpperCase(),
  }

  const department = await departmentsService.get(departmentId)
  if (!department) {
    return fail(404, `Department ${departmentId} not found`)
  }

  const { organizationId } = department
  if (changes.name !== undefined) {
    const [existing] = await departmentsService.list({ where: { organizationId, name: changes.name }, limit: 1 })
    if (existing && existing.id !== departmentId) {
      return fail(409, "A department with this name already exists")
    }
  }
  if (changes.issuePrefix !== undefined) {
    const [existing] = await departmentsService.list({ where: { organizationId, issuePrefix: changes.issuePrefix }, limit: 1 })
    if (existing && existing.id !== departmentId) {
      return fail(409, "Another department already uses this issue prefix")
    }
  }

  const defined = Object.fromEntries(Object.entries(changes as Record<string, unknown>).filter(([, value]) => value !== undefined)) as DepartmentChanges
  await departmentsService.update(departmentId, defined)

  return ok({ ...department, ...defined })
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
    // department admins can change their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["departments"],
      operationId: "updateDepartment",
      summary: "Change a department's name and issue settings",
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
          // e.g. SUP → SUP-1042; letters and digits, starting with a letter
          issuePrefix: { type: "string", pattern: "^[A-Za-z][A-Za-z0-9]{1,9}$" },
          autoCloseEnabled: { type: "boolean" },
          autoCloseDays: { type: "integer", minimum: 1, maximum: 365 },
        },
        required: ["handler"],
      },
      response: {
        200: departmentSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...rest } = req.body
      const result = await updateDepartment({ departmentId: handler.targetDepartmentId, ...rest })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
