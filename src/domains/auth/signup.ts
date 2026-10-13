import { userPublicSchema } from "$domains/users/schema"
import { JsonSchemaFastifyInstance } from "$types"
import { ACCOUNT_ROLE, AVATAR_COLOR } from "$types/users"
import service from "$utils/service"
import { hashPassword } from "$utils/auth/password"
import { findUserByEmail, normalizeEmail } from "$utils/auth/email"
import { isUniqueViolation } from "$utils/drizzle/errors"
import { authRateLimit, tooManyRequestsSchema } from "$utils/auth/rateLimit"

const usersService = service("users")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/signup",
    config: { rateLimit: authRateLimit },
    schema: {
      tags: ["auth"],
      operationId: "signup",
      summary: "Create a customer account",
      body: {
        type: "object",
        properties: {
          // at least one non-whitespace character
          name: { type: "string", maxLength: 255, pattern: "\\S" },
          email: { type: "string", format: "email", maxLength: 255 },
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
        429: tooManyRequestsSchema,
      },
    },
    handler: async(req, reply) => {
      const { password } = req.body
      const name = req.body.name.trim()
      const email = normalizeEmail(req.body.email)
      const emailTaken = () => reply.status(409).send({ message: "Email already in use" })

      if (await findUserByEmail(email)) {
        return emailTaken()
      }

      const passwordHash = await hashPassword(password)
      // a random colour, so avatars tell people apart from the start; changeable from the profile
      const avatarColors = Object.values(AVATAR_COLOR)
      const avatarColor = avatarColors[Math.floor(Math.random() * avatarColors.length)]

      // two signups with the same email at once: the check above passes for both, the index stops one
      const created = await usersService
        .insert({ name, email, passwordHash, role: ACCOUNT_ROLE.CUSTOMER, avatarColor })
        .catch((error: unknown) => {
          if (isUniqueViolation(error)) {
            return null
          }
          throw error
        })
      if (!created) {
        return emailTaken()
      }

      const { passwordHash: _passwordHash, ...user } = created
      return reply.send(user)
    },
  })
}
