import { findExchange } from "./conversations"
import { stopLiveAnswer } from "./liveAnswers"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"

/**
 * Stops an answer of the person's still being written, keeping what's written so far as its answer: its
 * stream ends with `done`. 404 for a question that isn't theirs, 409 when it isn't being written here.
 */
export const stopAssistantExchange = async({ userId, organizationId, exchangeId }: { userId: number, organizationId: number, exchangeId: number }) => {
  if (!await findExchange({ userId, organizationId }, exchangeId)) {
    return fail(404, `Question ${exchangeId} not found`)
  }
  if (!stopLiveAnswer(exchangeId, userId)) {
    return fail(409, "The answer isn't being written here")
  }
  return ok({ exchangeId })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/exchanges/stop",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["assistant"],
      operationId: "stopAssistantExchange",
      summary: "Stop an answer of mine still being written, keeping what's written so far",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetOrganizationId: { type: "number" } },
            required: ["targetOrganizationId"],
          },
          exchangeId: { type: "number" },
        },
        required: ["handler", "exchangeId"],
      },
      response: {
        200: { type: "object", properties: { exchangeId: { type: "number" } }, required: ["exchangeId"] },
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await stopAssistantExchange({ userId: req.user?.id ?? 0, organizationId: req.body.handler.targetOrganizationId, exchangeId: req.body.exchangeId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
