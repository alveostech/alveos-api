import { userSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import service from "$utils/service"

const usersService = service("users")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list",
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
          items: userSchema,
        },
      },
    },
    handler: async(_req, reply) => {
      const users = await usersService.list()
      return reply.send(users)
    },
  })
}
