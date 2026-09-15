import { userPublicSchema } from "$domains/users/schema"
import { JsonSchemaFastifyInstance } from "$types"
import service from "$utils/service"
import { verifyPassword } from "$utils/auth/password"
import { setAuthMarkerCookie } from "$utils/auth/authMarkerCookie"

const usersService = service("users")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/login",
    schema: {
      tags: ["auth"],
      operationId: "login",
      summary: "Log in with email and password",
      body: {
        type: "object",
        properties: {
          email: { type: "string" },
          password: { type: "string" },
        },
        required: ["email", "password"],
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
      const { email, password } = req.body

      const invalid = () => reply.status(401).send({ message: "Invalid email or password" })

      const [user] = await usersService.list({ where: { email }, limit: 1 })
      if (!user || !user.passwordHash) {
        return invalid()
      }

      if (user.blocked) {
        return invalid()
      }

      const validPassword = await verifyPassword(user.passwordHash, password)
      if (!validPassword) {
        return invalid()
      }

      req.session.userId = user.id
      await req.session.save()
      setAuthMarkerCookie(reply)

      return reply.send(user)
    },
  })
}
