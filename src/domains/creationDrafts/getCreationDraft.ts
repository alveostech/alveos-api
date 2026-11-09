import { findDraft, toCreationDraft } from "./drafts"
import { creationDraftSchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { requireAuth } from "$utils/auth/securityHook"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/get",
    // the person's own draft only: checked by findDraft
    config: { security: requireAuth() },
    schema: {
      tags: ["creationDrafts"],
      operationId: "getCreationDraft",
      summary: "A creation draft: its conversation, files, proposal and what's still missing",
      body: {
        type: "object",
        properties: { draftId: { type: "number" } },
        required: ["draftId"],
        additionalProperties: false,
      },
      // 409 never: a confirmed draft can be read
      response: { 200: creationDraftSchema, 404: messageSchema, 409: messageSchema },
    },
    handler: async(req, reply) => {
      const found = await findDraft(req.user, req.body.draftId, { allowConfirmed: true })
      if (found.error) {
        return reply.status(found.error.status).send({ message: found.error.message })
      }

      return reply.send(await toCreationDraft(found.data))
    },
  })
}
