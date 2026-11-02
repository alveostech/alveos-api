import { eq } from "drizzle-orm"
import { knowledgeItemSchema } from "./schema"
import { toKnowledgeItem, withAuthor } from "./items"
import { isInSpace, resolveSpace, spaceHandlerSchema, writeSpaceSecurity } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import { INDEXABLE_ITEM_TYPES, KNOWLEDGE_INDEX_PRIORITY } from "$types/knowledge"
import { knowledgeItemsTable } from "$schemas"
import service from "$utils/service"
import { queueForIndexing } from "$utils/knowledgeIndex/status"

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
    url: "/items/reindex",
    config: { security: writeSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "reindexKnowledgeItem",
      summary: "Queue an item of a knowledge space for semantic search indexing again, e.g. after it failed",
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
      if (!item || !isInSpace(item, space) || !INDEXABLE_ITEM_TYPES.includes(item.type)) {
        return reply.status(404).send({ message: `Item ${itemId} not found` })
      }

      await queueForIndexing(KNOWLEDGE_INDEX_PRIORITY.HIGH, eq(knowledgeItemsTable.id, itemId))
      const queued = await knowledgeItemsService.getOrFail(itemId, { with: withAuthor })

      return reply.send(toKnowledgeItem(queued))
    },
  })
}
