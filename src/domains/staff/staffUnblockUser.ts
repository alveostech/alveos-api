import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { STAFF_AUDIT_ACTION } from "$types/staff"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import { transaction } from "$utils/drizzle"
import service from "$utils/service"
import { recordStaffAction } from "$utils/staffAudit"

const usersService = service("users")

/** Unblocks an account blocked platform-wide: it can sign in again. */
export const staffUnblockUser = async({ actorId, userId }: { actorId: number, userId: number }) => {
  const user = await usersService.get(userId)
  if (!user) {
    return fail(404, `User ${userId} not found`)
  }
  if (!user.blocked) {
    return fail(409, "This account isn't blocked")
  }

  await transaction(async() => {
    await usersService.update(userId, { blocked: false })
    await recordStaffAction({ actorId, action: STAFF_AUDIT_ACTION.USER_UNBLOCKED, targetUserId: userId, details: { email: user.email } })
  })
  return ok({ userId })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/users/unblock",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "staffUnblockUser",
      summary: "Unblock an account blocked platform-wide",
      body: {
        type: "object",
        properties: { userId: { type: "number" } },
        required: ["userId"],
        additionalProperties: false,
      },
      response: { 200: {
        type: "object",
        properties: { userId: { type: "number" } },
        required: ["userId"],
        additionalProperties: false,
      }, 404: messageSchema, 409: messageSchema },
    },
    handler: async(req, reply) => {
      const result = await staffUnblockUser({ actorId: req.user?.id ?? 0, userId: req.body.userId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
