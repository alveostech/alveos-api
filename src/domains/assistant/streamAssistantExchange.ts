import { findExchange } from "./conversations"
import { openEventStream } from "./eventStream"
import { type LiveEvent, joinLiveAnswer } from "./liveAnswers"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { ASSISTANT_EXCHANGE_STATUS } from "$types/assistant"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"

/**
 * Follows again an answer still being written, e.g. after a reload: `snapshot` ({ text, tool, actions }) with
 * what it has so far, then the events of `askAssistantStream` until `done` or `error`.
 */
export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/exchanges/stream",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["assistant"],
      operationId: "streamAssistantExchange",
      summary: "Follow again, as Server-Sent Events, an answer of mine still being written",
      description: "Events: `snapshot` `{ text, tool, actions }` first, then `delta`, `tool` and `action` as `askAssistantStream`, until `done` or `error`. "
        + "409 when it isn't being written here (already answered, or by another instance): load the conversation, again until it's no longer ANSWERING.",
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
      // only before the stream starts
      response: { 404: messageSchema, 409: messageSchema },
    },
    handler: async(req, reply) => {
      const userId = req.user?.id ?? 0
      const { handler, exchangeId } = req.body
      const exchange = await findExchange({ userId, organizationId: handler.targetOrganizationId }, exchangeId)
      if (!exchange) {
        return reply.status(404).send({ message: `Question ${exchangeId} not found` })
      }

      // events that come before the stream is open are kept, so none is lost between the snapshot and them
      const early: LiveEvent[] = []
      let write: (event: LiveEvent) => void = event => early.push(event)
      const joined = exchange.status === ASSISTANT_EXCHANGE_STATUS.ANSWERING ? joinLiveAnswer(exchangeId, userId, event => write(event)) : null
      if (!joined) {
        return reply.status(409).send({ message: "The answer isn't being written here" })
      }

      const stream = openEventStream(reply)
      await new Promise<void>(resolve => {
        stream.onClose(() => {
          joined.leave()
          resolve()
        })
        write = event => {
          stream.send(event.event, event.data)
          if (event.event === "done" || event.event === "error") {
            joined.leave()
            stream.end()
            resolve()
          }
        }
        stream.send("snapshot", joined.snapshot)
        early.forEach(write)
      })
    },
  })
}
