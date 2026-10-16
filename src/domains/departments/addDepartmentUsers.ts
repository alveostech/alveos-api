import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"

const departmentsService = service("departments")
const organizationUsersService = service("organizationUsers")
const departmentUsersService = service("departmentUsers")

/**
 * Adds members of the department's organization to it, all with `role`; shared by the route and the
 * MCP tool. Users already in the department are skipped.
 */
export const addDepartmentUsers = async({ departmentId, userIds, role }: { departmentId: number, userIds: number[], role: DEPARTMENT_USER_ROLE }) => {
  if (new Set(userIds).size !== userIds.length) {
    return fail(400, "Each user can only appear once")
  }

  const department = await departmentsService.get(departmentId)
  if (!department) {
    return fail(404, `Department ${departmentId} not found`)
  }

  // only members of the department's own organization can join it
  const memberships = await organizationUsersService.list({
    where: { organizationId: department.organizationId, userId: { in: userIds } },
  })
  if (memberships.length !== userIds.length) {
    return fail(404, "Some users are not members of this organization")
  }

  const existing = await departmentUsersService.list({
    where: { departmentId, organizationUserId: { in: memberships.map(({ id }) => id) } },
  })
  const alreadyIn = new Set(existing.map(({ organizationUserId }) => organizationUserId))
  const toAdd = memberships.filter(({ id }) => !alreadyIn.has(id))

  if (toAdd.length > 0) {
    await departmentUsersService.insert(
      toAdd.map(({ id }) => ({ departmentId, organizationUserId: id, role })),
    )
  }

  return ok({ addedUserIds: toAdd.map(({ userId }) => userId) })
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
    url: "/add-users",
    // department admins manage their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["departments"],
      operationId: "addDepartmentUsers",
      summary: "Add members of the department's organization to the department, all with the same role",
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
          userIds: { type: "array", items: { type: "number" }, minItems: 1 },
          role: { type: "string", enum: [DEPARTMENT_USER_ROLE.ADMIN, DEPARTMENT_USER_ROLE.MEMBER] },
        },
        required: ["handler", "userIds", "role"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            // users already in the department are skipped, so this can be shorter than the request
            addedUserIds: { type: "array", items: { type: "number" } },
          },
          required: ["addedUserIds"],
          additionalProperties: false,
        },
        400: messageSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { userIds, role } = req.body
      const result = await addDepartmentUsers({ departmentId: req.body.handler.targetDepartmentId, userIds, role })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
