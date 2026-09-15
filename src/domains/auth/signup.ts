import { userPublicSchema } from "$domains/users/schema"
import { JsonSchemaFastifyInstance } from "$types"
import { ACCOUNT_ROLE } from "$types/users"
import service from "$utils/service"
import { hashPassword } from "$utils/auth/password"

const usersService = service("users")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/signup",
    schema: {
      tags: ["auth"],
      operationId: "signup",
      summary: "Create a customer account",
      body: {
        type: "object",
        properties: {
          name: { type: "string" },
          email: { type: "string" },
          password: { type: "string", minLength: 8 },
        },
        required: ["name", "email", "password"],
      },
      response: {
        200: userPublicSchema,
        409: {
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
      const { name, email, password } = req.body

      const [existing] = await usersService.list({ where: { email }, limit: 1 })
      if (existing) {
        reply.status(409).send({ message: "Email already in use" })
        return
      }

      const passwordHash = await hashPassword(password)
      const user = await usersService.insert({ name, email, passwordHash, role: ACCOUNT_ROLE.CUSTOMER })

      return reply.send(user)
    },
  })
}
