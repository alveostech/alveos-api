import { sendTemplateEmail } from "$emails/index"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { CODE_TYPE } from "$types/codes"
import { USER_ROLE } from "$types/roles"
import { STAFF_AUDIT_ACTION } from "$types/staff"
import { ACCOUNT_ROLE } from "$types/users"
import { fail, ok } from "$utils/actionResult"
import { appLinks } from "$utils/appLinks"
import { findUserByEmail, normalizeEmail } from "$utils/auth/email"
import { createCode } from "$utils/auth/codes"
import { requireRole } from "$utils/auth/securityHook"
import { randomAvatarColor } from "$utils/avatarColor"
import { isUniqueViolation } from "$utils/drizzle/errors"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"
import { recordStaffAction } from "$utils/staffAudit"

const usersService = service("users")

type InviteStaffInput = {
  /** The staff member inviting: the email is sent on their behalf, and the audit log names them. */
  inviter: { id: number, name: string }
  /** Used only for a new account; they can change it when completing it. */
  name: string
  email: string
}

/**
 * Makes someone Alveos staff by email. A new email gets a pending staff account and an invite link; an
 * existing account becomes staff right away and is notified. Nothing is saved if the email can't be sent.
 */
export const inviteStaff = async({ inviter, ...input }: InviteStaffInput) => {
  const name = input.name.trim()
  const email = normalizeEmail(input.email)
  const alreadyStaff = () => fail(409, "This person is already staff, or already invited")

  const existing = await findUserByEmail(email)
  if (existing?.blocked) {
    return fail(409, "This account can't be invited")
  }
  if (existing?.role === ACCOUNT_ROLE.STAFF) {
    return alreadyStaff()
  }

  const result = await transaction(async() => {
    if (existing) {
      await usersService.update(existing.id, { role: ACCOUNT_ROLE.STAFF })
    }
    const user = existing
      ? { ...existing, role: ACCOUNT_ROLE.STAFF }
      : await usersService.insert({
        name,
        email,
        role: ACCOUNT_ROLE.STAFF,
        avatarColor: randomAvatarColor(),
        accountCompleted: false,
      })

    await recordStaffAction({
      actorId: inviter.id,
      action: STAFF_AUDIT_ACTION.STAFF_INVITED,
      targetUserId: user.id,
      details: { email: user.email, existingAccount: !!existing },
    })

    // last, so a failed send rolls the whole invite back.
    // Someone still pending from an organization's invite has no password to log in with: they get a
    // staff invite instead, whose new code replaces the organization's (their membership stays)
    if (!user.accountCompleted) {
      const code = await createCode(user.id, CODE_TYPE.INVITE)
      await sendTemplateEmail({
        to: user.email,
        template: "StaffInviteEmail",
        params: { inviterName: inviter.name, inviteLink: appLinks.completeAccount(code) },
      })
      return { userId: user.id, status: "INVITED" as const }
    }

    await sendTemplateEmail({
      to: user.email,
      template: "AddedToStaffEmail",
      params: { inviterName: inviter.name, staffDashboardLink: appLinks.staffDashboard() },
    })
    return { userId: user.id, status: "ADDED" as const }
  }).catch((error: unknown) => {
    // the same new email invited twice at once: the unique email stops the second
    if (isUniqueViolation(error)) {
      return null
    }
    throw error
  })

  return result ? ok(result) : alreadyStaff()
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/invite",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "inviteStaff",
      summary: "Invite someone to the Alveos staff by email",
      description: "Without an account, or with one still pending: a pending staff account and an emailed link to set a password (`INVITED`). "
        + "With a completed account: staff right away, and notified (`ADDED`). Nothing is saved if the email can't be sent.",
      body: {
        type: "object",
        properties: {
          // used only for a new account; they can change it when completing it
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
            userId: { type: "number" },
            status: { type: "string", enum: ["INVITED", "ADDED"] },
          },
          required: ["userId", "status"],
          additionalProperties: false,
        },
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const inviter = { id: req.user?.id ?? 0, name: req.user?.name ?? "" }
      const result = await inviteStaff({ inviter, name: req.body.name, email: req.body.email })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
