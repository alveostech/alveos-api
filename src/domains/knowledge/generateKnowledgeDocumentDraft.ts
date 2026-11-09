import { requestDocumentDraft } from "./documentDrafts"
import { knowledgeItemSchema } from "./schema"
import { toKnowledgeItem, withAuthor } from "./items"
import { isInSpace, resolveSpace, spaceHandlerSchema, writeSpaceSecurity } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import { KNOWLEDGE_DOCUMENT_STATUS, KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import service from "$utils/service"

const knowledgeItemsService = service("knowledgeItems")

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
    url: "/documents/generate-draft",
    config: { security: writeSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "generateKnowledgeDocumentDraft",
      summary: "Have the language model draft an article from a document, or try again after it failed",
      description: "The draft is written in the background (`draftStatus`), next to the document. A recording whose transcription failed "
        + "is transcribed again. Nothing changes while a draft is being written, or once it's written.",
      body: {
        type: "object",
        properties: {
          handler: spaceHandlerSchema,
          itemId: { type: "number" },
        },
        required: ["handler", "itemId"],
      },
      response: {
        200: knowledgeItemSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const space = await resolveSpace(req.body.handler)
      if (!space) {
        return reply.status(404).send({ message: "Knowledge space not found" })
      }

      const { itemId } = req.body

      const item = await knowledgeItemsService.get(itemId)
      if (
        !item || !isInSpace(item, space) || item.type !== KNOWLEDGE_ITEM_TYPE.DOCUMENT
        || item.documentStatus !== KNOWLEDGE_DOCUMENT_STATUS.READY || !item.s3Key || !item.mimeType
      ) {
        return reply.status(404).send({ message: `Document ${itemId} not found` })
      }

      await requestDocumentDraft({ ...item, s3Key: item.s3Key, mimeType: item.mimeType })
      const requested = await knowledgeItemsService.getOrFail(itemId, { with: withAuthor })

      return reply.send(toKnowledgeItem(requested))
    },
  })
}
