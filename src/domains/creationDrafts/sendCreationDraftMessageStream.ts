import { requestContext } from "@fastify/request-context"
import { answerDraftMessage, startDraftMessage } from "./conversation"
import { openEventStream } from "$domains/assistant/eventStream"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { requireAuth } from "$utils/auth/securityHook"
import { DEFAULT_LOCALE } from "$utils/i18n"
import { LlmUnavailableError } from "$utils/llm"

/**
 * A message in a draft's conversation, answered as Server-Sent Events: `delta` ({ text }) for each piece
 * of the answer, `proposal` ({ organizationProposal, projectProposal, missing }) each time the model
 * changes it, then `done` (the creationDraftSchema as it is now) or `error` ({ reason: "unavailable" | "failed" }).
 * The message is saved before the stream starts; the answer only if the person stays until it's done.
 */
export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/messages/stream",
    // the person's own draft only: checked by startDraftMessage
    config: { security: requireAuth() },
    schema: {
      tags: ["creationDrafts"],
      operationId: "sendCreationDraftMessageStream",
      summary: "Send a message (and files) in a draft's conversation, with the answer streamed as Server-Sent Events",
      description: "Events: `delta` `{ text }` for each piece of the answer, `proposal` `{ organizationProposal, projectProposal, missing }` "
        + "each time the proposal changes, then `done` (a `creationDraftSchema`) or `error` `{ reason }`. "
        + "`fileIds`: files of the draft, uploaded, shared with this message (the model reads every file of the draft each time).",
      body: {
        type: "object",
        properties: {
          draftId: { type: "number" },
          text: { type: "string", maxLength: 10000 },
          fileIds: { type: "array", items: { type: "number" }, maxItems: 10 },
        },
        required: ["draftId", "text", "fileIds"],
        additionalProperties: false,
      },
      // only before the stream starts
      response: { 400: messageSchema, 404: messageSchema, 409: messageSchema },
    },
    handler: async(req, reply) => {
      const input = { user: req.user, ...req.body, locale: requestContext.get("locale") ?? DEFAULT_LOCALE }
      const started = await startDraftMessage(input)
      if (started.error) {
        return reply.status(started.error.status).send({ message: started.error.message })
      }

      const stream = openEventStream(reply)
      const aborted = new AbortController()
      stream.onClose(() => aborted.abort())
      try {
        const draft = await answerDraftMessage(started.data, input, {
          onText: text => stream.send("delta", { text }),
          onProposal: update => stream.send("proposal", update),
        }, aborted.signal)
        stream.send("done", draft)
      } catch (error) {
        if (!aborted.signal.aborted) {
          console.error("Creation draft stream failed", error)
        }
        stream.send("error", { reason: error instanceof LlmUnavailableError ? "unavailable" : "failed" })
      }
      stream.end()
    },
  })
}
