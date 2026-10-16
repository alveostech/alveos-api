import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"

const departmentUsersService = service("departmentUsers")

type RemoveDepartmentUserInput = {
  /** Who is making the change. */
  actorId: number
  departmentId: number
  userId: number
}

/** Removes a member from the department (they stay in the organization); shared by the route and the MCP tool. */
export const removeDepartmentUser = async({ actorId, departmentId, userId }: RemoveDepartmentUserInput) => {
  // Same rule as the organization's members: nobody removes themselves,
  // which also keeps at least one admin in the department.
  if (userId === actorId) {
    return fail(403, "You can't remove yourself from the department")
  }

  const [membership] = await departmentUsersService.list({
    where: { departmentId, organizationUser: { userId } },
    limit: 1,
  })
  if (!membership) {
    return fail(404, `User ${userId} is not a member of this department`)
  }

  await departmentUsersService.delete(membership.id)

  return ok({ userId })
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
    url: "/remove-user",
    // department admins manage their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["departments"],
      operationId: "removeDepartmentUser",
      summary: "Remove a member from the department (they stay in the organization)",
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
          userId: { type: "number" },
        },
        required: ["handler", "userId"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            userId: { type: "number" },
          },
          required: ["userId"],
          additionalProperties: false,
        },
        403: messageSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await removeDepartmentUser({
        actorId: req.user?.id ?? 0,
        departmentId: req.body.handler.targetDepartmentId,
        userId: req.body.userId,
      })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
