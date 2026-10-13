import { userPublicSchema } from "$domains/users/schema"
import { JsonSchemaFastifyInstance } from "$types"
import { findUserByEmail } from "$utils/auth/email"
import { verifyAgainstDummyHash, verifyPassword } from "$utils/auth/password"
import { authRateLimit, tooManyRequestsSchema } from "$utils/auth/rateLimit"
import { requireGuest } from "$utils/auth/securityHook"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/login",
    config: { security: requireGuest(), rateLimit: authRateLimit },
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
        429: tooManyRequestsSchema,
      },
    },
    handler: async(req, reply) => {
      const { email, password } = req.body

      const user = await findUserByEmail(email)

      // Always pay for one argon2 verification, even without an account to check against:
      // answering faster for unknown emails would tell which ones are registered.
      const validPassword = user?.passwordHash
        ? await verifyPassword(user.passwordHash, password)
        : await verifyAgainstDummyHash(password)

      if (!user || !validPassword || user.blocked) {
        return reply.status(401).send({ message: "Invalid email or password" })
      }

      // a fresh session id at every login, so an id known before it (session fixation) is worthless after
      // (saved by the session plugin when the reply is sent: saving here too would make it send a
      // stray Set-Cookie clearing the old id next to the new one)
      await req.session.regenerate()
      req.session.userId = user.id

      const { passwordHash: _passwordHash, ...publicUser } = user
      return reply.send(publicUser)
    },
  })
}
