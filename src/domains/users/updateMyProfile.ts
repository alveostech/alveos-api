import { userPublicSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { AVATAR_COLOR } from "$types/users"
import { requireAuth } from "$utils/auth/securityHook"
import service from "$utils/service"

const usersService = service("users")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/me/update",
    config: { security: requireAuth() },
    schema: {
      tags: ["users"],
      operationId: "updateMyProfile",
      summary: "Update the current user's own profile",
      body: {
        type: "object",
        properties: {
          // at least one non-whitespace character
          name: { type: "string", maxLength: 255, pattern: "\\S" },
          // omitted to keep the current one
          avatarColor: { type: "string", enum: Object.values(AVATAR_COLOR) },
        },
        required: ["name"],
        additionalProperties: false,
      },
      response: {
        200: userPublicSchema,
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

      const { avatarColor } = req.body
      await usersService.update(req.user.id, { name: req.body.name.trim(), ...(avatarColor && { avatarColor }) })
      const { passwordHash: _passwordHash, ...user } = await usersService.getOrFail(req.user.id)

      return reply.send(user)
    },
  })
}
