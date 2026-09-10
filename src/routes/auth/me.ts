import { userPublicSchema } from "$schemas/users"
import { JsonSchemaFastifyInstance } from "$types"
import requireAuth from "$utils/auth/requireAuth"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/me",
    preHandler: requireAuth,
    schema: {
      tags: ["auth"],
      operationId: "me",
      summary: "Get the current logged-in user",
      body: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      response: {
        200: userPublicSchema,
      },
    },
    handler: async(req, reply) => {
      return reply.send(req.user)
    },
  })
}
