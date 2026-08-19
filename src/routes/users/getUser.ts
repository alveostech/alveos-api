import { userSchema } from "$schemas/users"
import { JsonSchemaFastifyInstance } from "$types"
import service from "$utils/service"

const usersService = service("users")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/get",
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
        200: userSchema,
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
        reply.status(404).send({ message: `User ${id} not found` })
        return
      }

      return reply.send(user)
    },
  })
}
