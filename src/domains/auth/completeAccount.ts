import { userPublicSchema } from "$domains/users/schema"
import { JsonSchemaFastifyInstance } from "$types"
import { hashPassword } from "$utils/auth/password"
import { useCode } from "$utils/auth/codes"
import { authRateLimit, tooManyRequestsSchema } from "$utils/auth/rateLimit"
import { requireGuest } from "$utils/auth/securityHook"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"
import { findInvite, invalidCodeSchema } from "./invites"

const usersService = service("users")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/complete-account",
    // signed out only: the code from the invite email is the credential
    config: { security: requireGuest(), rateLimit: authRateLimit },
    schema: {
      tags: ["auth"],
      operationId: "completeAccount",
      summary: "Finish an invited account (name and password) and sign in",
      body: {
        type: "object",
        properties: {
          code: { type: "string", maxLength: 255 },
          // at least one non-whitespace character
          name: { type: "string", maxLength: 255, pattern: "\\S" },
          // same rule as changeMyPassword
          password: { type: "string", minLength: 8 },
        },
        required: ["code", "name", "password"],
        additionalProperties: false,
      },
      response: {
        200: userPublicSchema,
        404: invalidCodeSchema,
        429: tooManyRequestsSchema,
      },
    },
    handler: async(req, reply) => {
      const invite = await findInvite(req.body.code)
      if (invite.reason) {
        return reply.status(404).send({ reason: invite.reason })
      }

      const { user, codeId } = invite
      const passwordHash = await hashPassword(req.body.password)

      await transaction(async() => {
        await usersService.update(user.id, { name: req.body.name.trim(), passwordHash, accountCompleted: true })
        await useCode(codeId)
      })

      // signed in right away: the link proved they own the email (saved by the session plugin, see login)
      await req.session.regenerate()
      req.session.userId = user.id

      const { passwordHash: _passwordHash, ...completed } = await usersService.getOrFail(user.id)
      return reply.send(completed)
    },
  })
}
