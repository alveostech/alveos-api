import { documentsBucket } from "./items"
import { isInSpace, resolveSpace, spaceHandlerSchema, writeSpaceSecurity } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import service from "$utils/service"

const knowledgeItemsService = service("knowledgeItems")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/items/delete",
    config: { security: writeSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "deleteKnowledgeItem",
      summary: "Delete an item of a knowledge space, with its file if it's a document",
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
            id: { type: "number" },
          },
          required: ["id"],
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
      if (!item || !isInSpace(item, space)) {
        return reply.status(404).send({ message: `Item ${itemId} not found` })
      }

      await knowledgeItemsService.delete(itemId)

      // after the DB delete: a failure here leaves an orphaned file, never a row pointing to a missing one
      if (item.s3Key) {
        await documentsBucket.bucket.deleteObject(item.s3Key).catch(() => undefined)
      }

      return reply.send({ id: itemId })
    },
  })
}
