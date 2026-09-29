import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"
import service from "$utils/service"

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
    url: "/update-user",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["organizations"],
      operationId: "updateOrganizationUser",
      summary: "Change a member's organization role and/or block them in the organization",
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
          role: { type: "string", enum: [ORGANIZATION_USER_ROLE.ADMIN, ORGANIZATION_USER_ROLE.MEMBER] },
          blocked: { type: "boolean" },
        },
        required: ["handler", "userId"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            userId: { type: "number" },
            role: { type: "string", enum: [ORGANIZATION_USER_ROLE.ADMIN, ORGANIZATION_USER_ROLE.MEMBER] },
            blocked: { type: "boolean" },
          },
          required: ["userId", "role", "blocked"],
          additionalProperties: false,
        },
        403: messageSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { targetOrganizationId } = req.body.handler
      const { userId, role, blocked } = req.body

      // The caller is an active admin of this organization and can't demote/block themselves,
      // so the organization always keeps at least one active admin: no separate "last admin" check needed.
      if (userId === req.user?.id) {
        return reply.status(403).send({ message: "You can't change your own membership" })
      }

      const [membership] = await organizationUsersService.list({ where: { organizationId: targetOrganizationId, userId }, limit: 1 })
      if (!membership) {
        return reply.status(404).send({ message: `User ${userId} is not a member of this organization` })
      }

      await organizationUsersService.update(membership.id, { role, blocked })

      return reply.send({ userId, role: role ?? membership.role, blocked: blocked ?? membership.blocked })
    },
  })
}
