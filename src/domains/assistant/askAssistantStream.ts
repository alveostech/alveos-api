import { ASK_ASSISTANT_BODY, answerLive, answerStarted, askAssistantInput, conversationRefOf, startAsk } from "./askAssistant"
import { openEventStream } from "./eventStream"
import { startLiveAnswer } from "./liveAnswers"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { LlmUnavailableError } from "$utils/llm"

/**
 * `askAssistant`, answered as it's written: Server-Sent Events, first `conversation` ({ id, title, exchangeId })
 * in a saved conversation, `delta` ({ text }) for each piece of the answer, `tool` ({ name }) as Alvy looks
 * something up, `action` (an assistantActionSchema) as it proposes one, then `done` ({ answer, links,
 * sources, actions }) or `error` ({ reason: "unavailable" | "failed" }). A saved question is answered and
 * saved even if the person leaves: `streamAssistantExchange` follows it again, `stopAssistantExchange` stops
 * it. A quick question (not saved) stops when the person leaves.
 */
export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/ask/stream",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["assistant"],
      operationId: "askAssistantStream",
      summary: "Ask the assistant, with the answer streamed as Server-Sent Events",
      description: "Events: `conversation` `{ id, title, exchangeId }` first, only in a saved conversation (`conversationId` or `save`), "
        + "`delta` `{ text }` for each piece of the answer, `tool` `{ name }` for each look-up, `action` (an `assistantActionSchema`) for each proposed action, "
        + "then `done` `{ answer, links, sources, actions }` (as `askAssistant` answers) or `error` `{ reason }`.",
      body: ASK_ASSISTANT_BODY,
      // only before the stream starts: a department, file or conversation that isn't the person's, a file already sent
      response: { 400: messageSchema, 404: messageSchema, 409: messageSchema },
    },
    handler: async(req, reply) => {
      const input = askAssistantInput(req.user, req.body)
      const started = await startAsk(input)
      if (started.error) {
        return reply.status(started.error.status).send({ message: started.error.message })
      }

      const stream = openEventStream(reply)
      const conversation = conversationRefOf(started.data)
      if (conversation) {
        // a saved question is answered whether the person stays or not: leaving only stops this stream
        const live = startLiveAnswer(conversation.exchangeId, input.user.id)
        stream.onClose(live.subscribe(event => stream.send(event.event, event.data)))
        stream.send("conversation", conversation)
        await answerLive(started.data, input, live)
        stream.end()
        return
      }

      // a quick question isn't saved: the person leaving stops it
      const aborted = new AbortController()
      stream.onClose(() => aborted.abort())
      try {
        const answer = await answerStarted(started.data, input, {
          onText: text => stream.send("delta", { text }),
          onToolCall: name => stream.send("tool", { name }),
          onAction: action => stream.send("action", action),
        }, aborted.signal)
        stream.send("done", answer)
      } catch (error) {
        if (!aborted.signal.aborted) {
          console.error("Assistant stream failed", error)
        }
        stream.send("error", { reason: error instanceof LlmUnavailableError ? "unavailable" : "failed" })
      }
      stream.end()
    },
  })
}
