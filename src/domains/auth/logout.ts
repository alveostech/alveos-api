import { JsonSchemaFastifyInstance } from "$types"
import { requireAuth } from "$utils/auth/securityHook"
import { clearAuthMarkerCookie } from "$utils/auth/authMarkerCookie"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/logout",
    config: { security: requireAuth() },
    schema: {
      tags: ["auth"],
      operationId: "logout",
      summary: "Log out the current session",
      body: {
        type: "object",
        properties: {},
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
      },
    },
    handler: async(req, reply) => {
      await req.session.destroy()
      clearAuthMarkerCookie(reply)
      return reply.send({ message: "Logged out" })
    },
  })
}
