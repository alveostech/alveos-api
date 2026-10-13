import { userPublicSchema } from "$domains/users/schema"
import { endAllSessions } from "$domains/users/sessions"
import { JsonSchemaFastifyInstance } from "$types"
import { CODE_TYPE } from "$types/codes"
import { INVALID_CODE_REASON, findValidCode, useCode } from "$utils/auth/codes"
import { notifyPasswordChanged } from "$utils/auth/notifyPasswordChanged"
import { hashPassword } from "$utils/auth/password"
import { authRateLimit, tooManyRequestsSchema } from "$utils/auth/rateLimit"
import { requireGuest } from "$utils/auth/securityHook"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"
import { invalidCodeSchema } from "./invites"

const usersService = service("users")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/password-reset/confirm",
    // signed out only: the code from the reset email is the credential
    config: { security: requireGuest(), rateLimit: authRateLimit },
    schema: {
      tags: ["auth"],
      operationId: "resetPassword",
      summary: "Set a new password from a reset link, end every session, and sign in",
      body: {
        type: "object",
        properties: {
          code: { type: "string", maxLength: 255 },
          // same rule as completeAccount and changeMyPassword
          password: { type: "string", minLength: 8 },
        },
        required: ["code", "password"],
        additionalProperties: false,
      },
      response: {
        200: userPublicSchema,
        404: invalidCodeSchema,
        429: tooManyRequestsSchema,
      },
    },
    handler: async(req, reply) => {
      const found = await findValidCode(req.body.code, CODE_TYPE.RESET_PASSWORD)
      if (!found.valid) {
        return reply.status(404).send({ reason: found.reason })
      }

      const user = await usersService.get(found.code.userId)
      // blocked since the link was sent: no way back in through it
      if (!user || user.blocked) {
        return reply.status(404).send({ reason: INVALID_CODE_REASON.NOT_FOUND })
      }

      const passwordHash = await hashPassword(req.body.password)
      // whoever might have had the old password loses every session it opened
      await transaction(async() => {
        await usersService.update(user.id, { passwordHash })
        await useCode(found.code.id)
        await endAllSessions(user.id)
      })

      // signed in right away (saved by the session plugin, see login)
      await req.session.regenerate()
      req.session.userId = user.id

      await notifyPasswordChanged(user.email)

      const { passwordHash: _passwordHash, ...publicUser } = await usersService.getOrFail(user.id)
      return reply.send(publicUser)
    },
  })
}
