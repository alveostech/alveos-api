import { messageSchema } from "$domains/issueStatuses/statuses"
import { endAllSessions } from "$domains/users/sessions"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { STAFF_AUDIT_ACTION } from "$types/staff"
import { ACCOUNT_ROLE } from "$types/users"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"
import { recordStaffAction } from "$utils/staffAudit"

const usersService = service("users")
const organizationUsersService = service("organizationUsers")

type RevokeStaffInput = {
  actorId: number
  userId: number
}

/**
 * Takes someone off the staff. A pending invite is withdrawn: the account is deleted unless it's in an
 * organization, which keeps it as a customer still to complete. A completed account goes back to customer
 * and loses its sessions, so it stops acting as staff right away.
 */
export const revokeStaff = async({ actorId, userId }: RevokeStaffInput) => {
  if (userId === actorId) {
    return fail(400, "You can't take yourself off the staff")
  }

  const user = await usersService.get(userId)
  if (!user || user.role !== ACCOUNT_ROLE.STAFF) {
    return fail(404, `User ${userId} isn't staff`)
  }

  const pendingInvite = !user.accountCompleted
  const memberships = await organizationUsersService.count({ where: { userId } })

  await transaction(async() => {
    // before a possible delete: the row keeps the email, and its reference to the account is cleared
    await recordStaffAction({
      actorId,
      action: STAFF_AUDIT_ACTION.STAFF_REVOKED,
      targetUserId: user.id,
      details: { email: user.email, pendingInvite },
    })

    // deleting the account takes its invite codes and sessions with it
    if (pendingInvite && memberships === 0) {
      await usersService.delete(user.id)
      return
    }

    await usersService.update(user.id, { role: ACCOUNT_ROLE.CUSTOMER })
    await endAllSessions(user.id)
  })

  return ok({ userId })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/revoke",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "revokeStaff",
      summary: "Take someone off the staff, or withdraw their pending staff invite",
      description: "You can't take yourself off: another staff member has to, so the staff is never left empty.",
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
        400: messageSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await revokeStaff({ actorId: req.user?.id ?? 0, userId: req.body.userId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
