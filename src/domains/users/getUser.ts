import { userPublicSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const usersService = service("users")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/get",
    // any account, across organizations: Alveos staff only
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["users"],
      operationId: "getUser",
      body: {
        type: "object",
        properties: {
          id: { type: "number" },
        },
        required: ["id"],
      },
      summary: "Get user by id",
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
      },
    },
    handler: async(req, reply) => {
      const { id } = req.body
      const user = await usersService.get(id)

      if (!user) {
        return reply.status(404).send({ message: `User ${id} not found` })
      }

      const { passwordHash: _passwordHash, ...publicUser } = user
      return reply.send(publicUser)
    },
  })
}
