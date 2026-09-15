import { organizationUserPublicSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"

const organizationUsersService = service("organizationUsers")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list-users",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["organizations"],
      operationId: "listOrganizationUsers",
      summary: "Get the users belonging to an organization, with their membership role",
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
        },
        required: ["handler"],
      },
      response: {
        200: {
          type: "array",
          items: organizationUserPublicSchema,
        },
      },
    },
    handler: async(req, reply) => {
      const { targetOrganizationId } = req.body.handler

      const memberships = await organizationUsersService.list({
        where: { organizationId: targetOrganizationId },
        with: { user: true },
      })

      const users = memberships.flatMap(({ user, role }) => {
        if (!user) {
          return []
        }
        const { passwordHash: _passwordHash, ...publicUser } = user
        return [{ ...publicUser, role }]
      })

      return reply.send(users)
    },
  })
}
