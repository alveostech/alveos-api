import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"
import { ownMembershipChangeError } from "./ownMembership"

const departmentUsersService = service("departmentUsers")

type UpdateDepartmentUserInput = {
  /** Who is making the change. */
  actorId: number
  departmentId: number
  userId: number
  role: DEPARTMENT_USER_ROLE
}

/** Changes a member's role in the department; shared by the route and the MCP tool. */
export const updateDepartmentUser = async({ actorId, departmentId, userId, role }: UpdateDepartmentUserInput) => {
  const [membership] = await departmentUsersService.list({
    where: { departmentId, organizationUser: { userId } },
    limit: 1,
  })
  if (!membership) {
    return fail(404, `User ${userId} is not a member of this department`)
  }

  // nobody changes their own membership, except an org admin (see ownMembershipChangeError)
  if (userId === actorId) {
    const refused = await ownMembershipChangeError({ actorId, departmentId, membership, keepsAdminRole: role === DEPARTMENT_USER_ROLE.ADMIN })
    if (refused) {
      return fail(refused.status, refused.message)
    }
  }

  await departmentUsersService.update(membership.id, { role })

  return ok({ userId, role })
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
    url: "/update-user",
    // department admins manage their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["departments"],
      operationId: "updateDepartmentUser",
      summary: "Change a member's role in the department",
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
          role: { type: "string", enum: [DEPARTMENT_USER_ROLE.ADMIN, DEPARTMENT_USER_ROLE.MEMBER] },
        },
        required: ["handler", "userId", "role"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            userId: { type: "number" },
            role: { type: "string", enum: [DEPARTMENT_USER_ROLE.ADMIN, DEPARTMENT_USER_ROLE.MEMBER] },
          },
          required: ["userId", "role"],
          additionalProperties: false,
        },
        403: messageSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { userId, role } = req.body
      const result = await updateDepartmentUser({
        actorId: req.user?.id ?? 0,
        departmentId: req.body.handler.targetDepartmentId,
        userId,
        role,
      })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
