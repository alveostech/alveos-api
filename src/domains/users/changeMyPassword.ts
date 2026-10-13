import { endOtherSessions } from "./sessions"
import { JsonSchemaFastifyInstance } from "$types"
import { requireAuth } from "$utils/auth/securityHook"
import { hashPassword, verifyPassword } from "$utils/auth/password"
import { notifyPasswordChanged } from "$utils/auth/notifyPasswordChanged"
import service from "$utils/service"

const usersService = service("users")

const messageSchema = {
  type: "object",
  properties: {
    message: { type: "string" },
  },
  required: ["message"],
  additionalProperties: false,
} as const

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/me/change-password",
    config: { security: requireAuth() },
    schema: {
      tags: ["users"],
      operationId: "changeMyPassword",
      summary: "Change the current user's password",
      description: "Every other session of the user ends; the current one stays signed in.",
      body: {
        type: "object",
        properties: {
          currentPassword: { type: "string" },
          // same rule as completeAccount
          newPassword: { type: "string", minLength: 8 },
        },
        required: ["currentPassword", "newPassword"],
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            endedSessions: { type: "number" },
          },
          required: ["endedSessions"],
          additionalProperties: false,
        },
        400: messageSchema,
        401: messageSchema,
      },
    },
    handler: async(req, reply) => {
      if (!req.user) {
        return reply.status(401).send({ message: "Unauthorized" })
      }

      const { currentPassword, newPassword } = req.body

      // accounts without a password (e.g. created by staff) can't prove the current one
      const valid = req.user.passwordHash !== null && await verifyPassword(req.user.passwordHash, currentPassword)
      if (!valid) {
        return reply.status(400).send({ message: "The current password is wrong" })
      }

      await usersService.update(req.user.id, { passwordHash: await hashPassword(newPassword) })
      const endedSessions = await endOtherSessions(req.user.id, req.session.sessionId)
      await notifyPasswordChanged(req.user.email)

      return reply.send({ endedSessions })
    },
  })
}
