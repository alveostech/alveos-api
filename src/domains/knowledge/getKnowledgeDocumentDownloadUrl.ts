import { documentsBucket } from "./items"
import { isInSpace, readSpaceSecurity, resolveSpace, spaceHandlerSchema } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import { KNOWLEDGE_DOCUMENT_STATUS, KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import service from "$utils/service"

const knowledgeItemsService = service("knowledgeItems")

const DOWNLOAD_URL_EXPIRES_IN_SECONDS = 5 * 60

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/documents/download-url",
    config: { security: readSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "getKnowledgeDocumentDownloadUrl",
      summary: "Get a short-lived URL to download a document's file",
      body: {
        type: "object",
        properties: {
          handler: spaceHandlerSchema,
          itemId: { type: "number" },
        },
        required: ["handler", "itemId"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            url: { type: "string" },
          },
          required: ["url"],
          additionalProperties: false,
        },
        404: {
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
      const space = await resolveSpace(req.body.handler)
      if (!space) {
        return reply.status(404).send({ message: "Knowledge space not found" })
      }

      const { itemId } = req.body

      const item = await knowledgeItemsService.get(itemId)
      if (
        !item || !isInSpace(item, space) || item.type !== KNOWLEDGE_ITEM_TYPE.DOCUMENT
        || item.documentStatus !== KNOWLEDGE_DOCUMENT_STATUS.READY || !item.s3Key
      ) {
        return reply.status(404).send({ message: `Document ${itemId} not found` })
      }

      // downloaded under its title rather than the storage key
      const { url } = await documentsBucket.bucket.getObjectSignedUrl(item.s3Key, {
        command: { ResponseContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(item.title)}` },
        presign: { expiresIn: DOWNLOAD_URL_EXPIRES_IN_SECONDS },
      })

      return reply.send({ url })
    },
  })
}
