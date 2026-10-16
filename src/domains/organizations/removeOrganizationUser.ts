import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"
import { transaction } from "$utils/drizzle/transaction"
import { fail, ok } from "$utils/actionResult"

const usersService = service("users")
const organizationUsersService = service("organizationUsers")

type RemoveOrganizationUserInput = {
  /** Who is making the change. */
  actorId: number
  organizationId: number
  userId: number
}

/** Removes a member from the organization, with their department memberships; shared by the route and the MCP tool. */
export const removeOrganizationUser = async({ actorId, organizationId, userId }: RemoveOrganizationUserInput) => {
  // The caller is an active admin of this organization and can't remove themselves,
  // so the organization always keeps at least one active admin: no separate "last admin" check needed.
  if (userId === actorId) {
    return fail(403, "You can't remove yourself from the organization")
  }

  const [membership] = await organizationUsersService.list({ where: { organizationId, userId }, limit: 1 })
  if (!membership) {
    return fail(404, `User ${userId} is not a member of this organization`)
  }

  await transaction(async() => {
    // DepartmentUsers rows go with it (onDelete: "cascade")
    await organizationUsersService.delete(membership.id)

    // Removing a pending invite: an account never completed and in no other organization is
    // deleted too (its invite codes go with it). Any other account stays.
    const user = await usersService.get(userId)
    const otherMemberships = await organizationUsersService.count({ where: { userId } })
    if (user && !user.accountCompleted && otherMemberships === 0) {
      await usersService.delete(userId)
    }
  })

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
    config: { security: requireRole(USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["organizations"],
      operationId: "removeOrganizationUser",
      summary: "Remove a member from the organization, with all their department memberships",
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
      const result = await removeOrganizationUser({
        actorId: req.user?.id ?? 0,
        organizationId: req.body.handler.targetOrganizationId,
        userId: req.body.userId,
      })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
