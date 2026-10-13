import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"
import { transaction } from "$utils/drizzle/transaction"

const usersService = service("users")
const organizationUsersService = service("organizationUsers")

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
      const { targetOrganizationId } = req.body.handler
      const { userId } = req.body

      // The caller is an active admin of this organization and can't remove themselves,
      // so the organization always keeps at least one active admin: no separate "last admin" check needed.
      if (userId === req.user?.id) {
        return reply.status(403).send({ message: "You can't remove yourself from the organization" })
      }

      const [membership] = await organizationUsersService.list({ where: { organizationId: targetOrganizationId, userId }, limit: 1 })
      if (!membership) {
        return reply.status(404).send({ message: `User ${userId} is not a member of this organization` })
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

      return reply.send({ userId })
    },
  })
}
