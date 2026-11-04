import { ASK_ASSISTANT_BODY, assistantContext } from "./askAssistant"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { LlmUnavailableError, streamText } from "$utils/llm"

/**
 * `askAssistant`, answered as it's written: Server-Sent Events, `delta` ({ text }) for each piece of the
 * answer, then `done` ({ answer, links, sources }) or `error` ({ reason: "unavailable" | "failed" }).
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
      description: "Events: `delta` `{ text }` for each piece of the answer, then `done` `{ answer, links, sources }` (as `askAssistant` answers) or `error` `{ reason }`.",
      body: ASK_ASSISTANT_BODY,
    },
    handler: async(req, reply) => {
      const input = {
        userId: req.user?.id ?? 0,
        organizationId: req.body.handler.targetOrganizationId,
        question: req.body.question,
        history: req.body.history,
      }
      const context = await assistantContext(input)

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
        const answer = await streamText(context.request, text => send("delta", { text }), aborted.signal)
        send("done", { answer: answer.trim(), links: context.links, sources: context.sources })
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
