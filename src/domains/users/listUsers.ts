import { userPublicSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const usersService = service("users")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list",
    // every account, across organizations: Alveos staff only
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["users"],
      operationId: "listUsers",
      summary: "Get all users",
      body: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      response: {
        200: {
          type: "array",
          items: userPublicSchema,
        },
      },
    },
    handler: async(_req, reply) => {
      const users = await usersService.list({ columns: { passwordHash: false } })
      return reply.send(users)
    },
  })
}
