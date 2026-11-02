import { knowledgeItemSchema } from "./schema"
import { toKnowledgeItem, withAuthor } from "./items"
import { isInSpace, resolveSpace, spaceHandlerSchema, writeSpaceSecurity } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import { INDEXABLE_ITEM_TYPES } from "$types/knowledge"
import service from "$utils/service"
import { markForIndexing } from "$utils/knowledgeIndex/status"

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
    url: "/items/rename",
    config: { security: writeSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "renameKnowledgeItem",
      summary: "Rename an item of a knowledge space, e.g. a document (articles also change their title with updateKnowledgeArticle)",
      body: {
        type: "object",
        properties: {
          handler: spaceHandlerSchema,
          itemId: { type: "number" },
          // at least one non-whitespace character
          title: { type: "string", maxLength: 255, pattern: "\\S" },
        },
        required: ["handler", "itemId", "title"],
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
      const title = req.body.title.trim()
      const item = await knowledgeItemsService.get(itemId)
      if (!item || !isInSpace(item, space)) {
        return reply.status(404).send({ message: `Item ${itemId} not found` })
      }

      // the title leads every passage: an indexed item is indexed again
      await knowledgeItemsService.update(itemId, { title, ...INDEXABLE_ITEM_TYPES.includes(item.type) ? markForIndexing() : {} })
      const renamed = await knowledgeItemsService.getOrFail(itemId, { with: withAuthor })

      return reply.send(toKnowledgeItem(renamed))
    },
  })
}
