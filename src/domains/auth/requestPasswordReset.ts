import { JsonSchemaFastifyInstance } from "$types"
import { CODE_TYPE } from "$types/codes"
import { appLinks } from "$utils/appLinks"
import { createCode } from "$utils/auth/codes"
import { findUserByEmail } from "$utils/auth/email"
import { authRateLimit, tooManyRequestsSchema } from "$utils/auth/rateLimit"
import { requireGuest } from "$utils/auth/securityHook"
import { sendTemplateEmail } from "$emails/index"

/** Emails a reset link if `email` belongs to an active account with a password. */
const sendResetLink = async(email: string) => {
  const user = await findUserByEmail(email)
  // a pending invite has no password to reset, a blocked account mustn't get back in
  if (!user || user.blocked || !user.accountCompleted) {
    return
  }
  const code = await createCode(user.id, CODE_TYPE.RESET_PASSWORD)
  await sendTemplateEmail({ to: user.email, template: "ResetPasswordEmail", params: { resetLink: appLinks.resetPassword(code) } })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/password-reset/request",
    config: { security: requireGuest(), rateLimit: authRateLimit },
    schema: {
      tags: ["auth"],
      operationId: "requestPasswordReset",
      summary: "Email a password reset link, if the email belongs to an account",
      description: "Always answers the same, account or not, so it can't be used to find out who has one.",
      body: {
        type: "object",
        properties: {
          email: { type: "string", maxLength: 255 },
        },
        required: ["email"],
        additionalProperties: false,
      },
      response: {
        200: {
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
      // Not awaited: waiting for the email would make an existing account answer slower than a
      // missing one. Sent right after (no queue); a failure can only be logged — the answer is the same.
      void sendResetLink(req.body.email).catch((error: unknown) => {
        console.error("Password reset email not sent", error)
      })

      return reply.send({ message: "If an account exists for this email, a reset link is on its way" })
    },
  })
}
