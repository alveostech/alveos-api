import { confirmDocument } from "./documentDrafts"
import { knowledgeItemSchema } from "./schema"
import { documentsBucket, toKnowledgeItem, withAuthor } from "./items"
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
    url: "/documents/confirm-upload",
    config: { security: writeSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "confirmKnowledgeDocumentUpload",
      summary: "Mark a document as ready once its file has been uploaded",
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
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const space = await resolveSpace(req.body.handler)
      if (!space) {
        return reply.status(404).send({ message: "Knowledge space not found" })
      }

      const { itemId } = req.body

      const item = await knowledgeItemsService.get(itemId, { with: withAuthor })
      if (!item || !isInSpace(item, space) || item.type !== KNOWLEDGE_ITEM_TYPE.DOCUMENT || !item.s3Key || !item.mimeType) {
        return reply.status(404).send({ message: `Document ${itemId} not found` })
      }

      // confirming twice is harmless
      if (item.documentStatus === KNOWLEDGE_DOCUMENT_STATUS.READY) {
        return reply.send(toKnowledgeItem(item))
      }

      const { exists, size } = await documentsBucket.bucket.headObject(item.s3Key)
      if (!exists || size !== item.size) {
        return reply.status(409).send({ message: "The document's file has not been uploaded" })
      }

      // a recording starts its transcription, a draft asked of the file its job
      await confirmDocument({ ...item, s3Key: item.s3Key, mimeType: item.mimeType })
      const confirmed = await knowledgeItemsService.getOrFail(itemId, { with: withAuthor })

      return reply.send(toKnowledgeItem(confirmed))
    },
  })
}
