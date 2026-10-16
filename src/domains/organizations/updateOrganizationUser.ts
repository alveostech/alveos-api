import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"

const organizationUsersService = service("organizationUsers")

type UpdateOrganizationUserInput = {
  /** Who is making the change. */
  actorId: number
  organizationId: number
  userId: number
  role?: ORGANIZATION_USER_ROLE
  blocked?: boolean
}

/** Changes a member's organization role and/or block state; shared by the route and the MCP tool. */
export const updateOrganizationUser = async({ actorId, organizationId, userId, role, blocked }: UpdateOrganizationUserInput) => {
  // The caller is an active admin of this organization and can't demote/block themselves,
  // so the organization always keeps at least one active admin: no separate "last admin" check needed.
  if (userId === actorId) {
    return fail(403, "You can't change your own membership")
  }

  const [membership] = await organizationUsersService.list({ where: { organizationId, userId }, limit: 1 })
  if (!membership) {
    return fail(404, `User ${userId} is not a member of this organization`)
  }

  await organizationUsersService.update(membership.id, { role, blocked })

  return ok({ userId, role: role ?? membership.role, blocked: blocked ?? membership.blocked })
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
      const { userId, role, blocked } = req.body
      const result = await updateOrganizationUser({
        actorId: req.user?.id ?? 0,
        organizationId: req.body.handler.targetOrganizationId,
        userId,
        role,
        blocked,
      })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
