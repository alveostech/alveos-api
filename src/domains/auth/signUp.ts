import { JsonSchemaFastifyInstance } from "$types"
import { CODE_TYPE } from "$types/codes"
import { appLinks } from "$utils/appLinks"
import { createCode } from "$utils/auth/codes"
import { findUserByEmail } from "$utils/auth/email"
import { authRateLimit, tooManyRequestsSchema } from "$utils/auth/rateLimit"
import { requireGuest } from "$utils/auth/securityHook"
import { randomAvatarColor } from "$utils/avatarColor"
import service from "$utils/service"
import { sendTemplateEmail } from "$emails/index"

const usersService = service("users")

/**
 * A new email gets a pending account (no password) and a sign-up link; a pending one (invited, or
 * signed up before) a new link, which finishes it the same way. A completed account is left as it
 * is and told so; a blocked one gets nothing.
 */
export const signUp = async({ name, email }: { name: string, email: string }) => {
  const existing = await findUserByEmail(email)
  if (existing?.blocked) {
    return
  }
  if (existing?.accountCompleted) {
    await sendTemplateEmail({
      to: existing.email,
      template: "AlreadyHaveAccountEmail",
      params: { loginLink: appLinks.login(), forgotPasswordLink: appLinks.forgotPassword() },
    })
    return
  }

  const user = existing ?? await usersService.insert({
    name: name.trim(),
    email: email.trim(),
    accountCompleted: false,
    avatarColor: randomAvatarColor(),
  })
  const code = await createCode(user.id, CODE_TYPE.SIGN_UP)
  await sendTemplateEmail({ to: user.email, template: "SignUpEmail", params: { signUpLink: appLinks.completeAccount(code) } })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/sign-up",
    config: { security: requireGuest(), rateLimit: authRateLimit },
    schema: {
      tags: ["auth"],
      operationId: "signUp",
      summary: "Sign up: email a link to finish creating the account (name and password)",
      description: "Always answers the same, account or not, so it can't be used to find out who has one. "
        + "The link opens the complete-account page, as an invite's does.",
      body: {
        type: "object",
        properties: {
          // at least one non-whitespace character; a suggestion they can change when finishing the account
          name: { type: "string", maxLength: 255, pattern: "\\S" },
          email: { type: "string", format: "email", maxLength: 255 },
        },
        required: ["name", "email"],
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
      // Not awaited, as requestPasswordReset: waiting for the email would make a new email answer
      // slower than an existing one. A failure can only be logged — the answer is the same.
      void signUp(req.body).catch((error: unknown) => {
        console.error("Sign-up email not sent", error)
      })

      return reply.send({ message: "Check your email to finish creating your account" })
    },
  })
}
