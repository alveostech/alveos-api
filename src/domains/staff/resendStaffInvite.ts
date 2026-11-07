import { sendTemplateEmail } from "$emails/index"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { CODE_TYPE } from "$types/codes"
import { USER_ROLE } from "$types/roles"
import { STAFF_AUDIT_ACTION } from "$types/staff"
import { ACCOUNT_ROLE } from "$types/users"
import { fail, ok } from "$utils/actionResult"
import { appLinks } from "$utils/appLinks"
import { createCode } from "$utils/auth/codes"
import { requireRole } from "$utils/auth/securityHook"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"
import { recordStaffAction } from "$utils/staffAudit"

const usersService = service("users")

type ResendStaffInviteInput = {
  inviter: { id: number, name: string }
  userId: number
}

/** Sends a pending staff member a new invite link; the previous one stops working. */
export const resendStaffInvite = async({ inviter, userId }: ResendStaffInviteInput) => {
  const user = await usersService.get(userId)
  // only staff who haven't completed their account have an invite to resend
  if (!user || user.role !== ACCOUNT_ROLE.STAFF || user.accountCompleted) {
    return fail(404, `No pending staff invite for user ${userId}`)
  }

  // a failed send keeps the previous link working
  await transaction(async() => {
    await recordStaffAction({
      actorId: inviter.id,
      action: STAFF_AUDIT_ACTION.STAFF_INVITE_RESENT,
      targetUserId: user.id,
      details: { email: user.email },
    })
    const code = await createCode(user.id, CODE_TYPE.INVITE)
    await sendTemplateEmail({
      to: user.email,
      template: "StaffInviteEmail",
      params: { inviterName: inviter.name, inviteLink: appLinks.completeAccount(code) },
    })
  })

  return ok({ userId })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/resend-invite",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "resendStaffInvite",
      summary: "Send a pending staff member a new invite link; the previous one stops working",
      body: {
        type: "object",
        properties: {
          userId: { type: "number" },
        },
        required: ["userId"],
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            userId: { type: "number" },
          },
          required: ["userId"],
          additionalProperties: false,
        },
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const inviter = { id: req.user?.id ?? 0, name: req.user?.name ?? "" }
      const result = await resendStaffInvite({ inviter, userId: req.body.userId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
