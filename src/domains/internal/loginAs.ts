import { userPublicSchema } from "$domains/users/schema"
import { JsonSchemaFastifyInstance } from "$types"
import service from "$utils/service"

const usersService = service("users")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/users/login-as",
    schema: {
      tags: ["internal"],
      operationId: "internalLoginAsUser",
      summary: "[dev] Log in as any user, no password check",
      body: {
        type: "object",
        properties: {
          userId: { type: "number" },
        },
        required: ["userId"],
        additionalProperties: false,
      },
      response: {
        200: userPublicSchema,
        404: {
          type: "object",
          properties: {
            message: { type: "string" },
          },
          required: ["message"],
          additionalProperties: false,
        },
        403: {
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
      const { userId } = req.body

      const user = await usersService.get(userId)
      if (!user) {
        return reply.status(404).send({ message: "User not found" })
      }

      if (user.blocked) {
        return reply.status(403).send({ message: "User is blocked" })
      }

      // saved by the session plugin when the reply is sent (see login)
      await req.session.regenerate()
      req.session.userId = user.id

      return reply.send(user)
    },
  })
}
