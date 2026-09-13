import { userWithOrganizationsSchema } from "$schemas/users"
import { JsonSchemaFastifyInstance } from "$types"
import requireAuth from "$utils/auth/requireAuth"
import service from "$utils/service"

const usersService = service("users")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/me",
    preHandler: requireAuth,
    schema: {
      tags: ["auth"],
      operationId: "me",
      summary: "Get the current logged-in user, with their organization memberships",
      body: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      response: {
        200: userWithOrganizationsSchema,
      },
    },
    handler: async(req, reply) => {
      if (!req.user) {
        return reply.status(401).send()
      }

      const user = await usersService.getOrFail(req.user.id, {
        with: {
          organizationUsers: {
            with: { organization: true },
          },
        },
      })
      return reply.send(user)
    },
  })
}
