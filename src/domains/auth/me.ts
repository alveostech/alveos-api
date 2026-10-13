import { userWithOrganizationsSchema } from "$domains/users/schema"
import { getUserWithOrganizations } from "$domains/users/userWithOrganizations"
import { JsonSchemaFastifyInstance } from "$types"
import { requireAuth } from "$utils/auth/securityHook"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/me",
    config: { security: requireAuth() },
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
        401: {
          type: "object",
          properties: {
            message: { type: "string" },
          },
          required: ["message"],
          additionalProperties: false,
        },
      },
    },
    handler: async(req, reply) => {
      if (!req.user) {
        return reply.status(401).send({ message: "Unauthorized" })
      }

      const user = await getUserWithOrganizations(req.user.id)
      return reply.send(user)
    },
  })
}
