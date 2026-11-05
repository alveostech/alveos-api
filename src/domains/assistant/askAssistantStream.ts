import { ASK_ASSISTANT_BODY, answerFrom, askAssistantInput, assistantContext } from "./askAssistant"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { LlmUnavailableError } from "$utils/llm"

/**
 * `askAssistant`, answered as it's written: Server-Sent Events, `delta` ({ text }) for each piece of the
 * answer, `tool` ({ name }) as Alvy looks something up, `action` (an assistantActionSchema) as it proposes
 * one, then `done` ({ answer, links, sources, actions }) or `error` ({ reason: "unavailable" | "failed" }).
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
      description: "Events: `delta` `{ text }` for each piece of the answer, `tool` `{ name }` for each look-up, `action` (an `assistantActionSchema`) for each proposed action, "
        + "then `done` `{ answer, links, sources, actions }` (as `askAssistant` answers) or `error` `{ reason }`.",
      body: ASK_ASSISTANT_BODY,
      // only before the stream starts: a file that isn't the person's
      response: { 404: messageSchema },
    },
    handler: async(req, reply) => {
      const input = askAssistantInput(req.user, req.body)
      const result = await assistantContext(input)
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      const context = result.data

      // written by hand from here: keep the headers the hooks set (CORS, session cookie)
      reply.hijack()
      for (const [name, value] of Object.entries(reply.getHeaders())) {
        if (value !== undefined) {
          reply.raw.setHeader(name, value)
        }
      }
      reply.raw.writeHead(200, {
        "content-type": "text/event-stream",
        "cache-control": "no-cache",
        connection: "keep-alive",
      })
      const send = (event: string, data: unknown) => reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)

      // the person left: stop generating
      const aborted = new AbortController()
      reply.raw.on("close", () => aborted.abort())

      try {
        const answer = await answerFrom(context, input, {
          onText: text => send("delta", { text }),
          onToolCall: name => send("tool", { name }),
          onAction: action => send("action", action),
        }, aborted.signal)
        send("done", answer)
      } catch (error) {
        if (!aborted.signal.aborted) {
          console.error("Assistant stream failed", error)
        }
        send("error", { reason: error instanceof LlmUnavailableError ? "unavailable" : "failed" })
      }
      reply.raw.end()
    },
  })
}
