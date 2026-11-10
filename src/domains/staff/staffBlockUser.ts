import { messageSchema } from "$domains/issueStatuses/statuses"
import { endAllSessions } from "$domains/users/sessions"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { STAFF_AUDIT_ACTION } from "$types/staff"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import { transaction } from "$utils/drizzle"
import service from "$utils/service"
import { recordStaffAction } from "$utils/staffAudit"

const usersService = service("users")

const MAX_REASON_LENGTH = 1000

/**
 * Blocks an account platform-wide: it's signed out everywhere and can't sign in again until unblocked.
 * Its memberships stay. You can't block yourself.
 */
export const staffBlockUser = async({ actorId, userId, reason }: { actorId: number, userId: number, reason: string }) => {
  if (userId === actorId) {
    return fail(400, "You can't block yourself")
  }
  const user = await usersService.get(userId)
  if (!user) {
    return fail(404, `User ${userId} not found`)
  }
  if (user.blocked) {
    return fail(409, "This account is already blocked")
  }

  await transaction(async() => {
    await usersService.update(userId, { blocked: true })
    await endAllSessions(userId)
    await recordStaffAction({ actorId, action: STAFF_AUDIT_ACTION.USER_BLOCKED, targetUserId: userId, details: { email: user.email, reason } })
  })
  return ok({ userId })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/users/block",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "staffBlockUser",
      summary: "Block an account platform-wide: signed out everywhere, no sign-in until unblocked",
      body: {
        type: "object",
        properties: { userId: { type: "number" }, reason: { type: "string", minLength: 1, maxLength: MAX_REASON_LENGTH } },
        required: ["userId", "reason"],
        additionalProperties: false,
      },
      response: { 200: {
        type: "object",
        properties: { userId: { type: "number" } },
        required: ["userId"],
        additionalProperties: false,
      }, 400: messageSchema, 404: messageSchema, 409: messageSchema },
    },
    handler: async(req, reply) => {
      const result = await staffBlockUser({ actorId: req.user?.id ?? 0, userId: req.body.userId, reason: req.body.reason.trim() })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
