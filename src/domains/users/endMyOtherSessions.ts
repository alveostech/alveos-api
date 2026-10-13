import { endOtherSessions } from "./sessions"
import { JsonSchemaFastifyInstance } from "$types"
import { requireAuth } from "$utils/auth/securityHook"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/me/sessions/end-others",
    config: { security: requireAuth() },
    schema: {
      tags: ["users"],
      operationId: "endMyOtherSessions",
      summary: "Sign the current user out everywhere except this session",
      body: {
        type: "object",
        properties: {},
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
        401: {
          type: "object",
          properties: {
            message: { type: "string" },
          },
          required: ["message"],
          additionalProperties: false,
        },
      },
    },
    handler: async(req, reply) => {
      if (!req.user) {
        return reply.status(401).send({ message: "Unauthorized" })
      }

      const endedSessions = await endOtherSessions(req.user.id, req.session.sessionId)

      return reply.send({ endedSessions })
    },
  })
}
