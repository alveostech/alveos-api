import { knowledgeItemSchema } from "./schema"
import { MAX_WEBSITE_URL_LENGTH, WEBSITE_URL_PATTERN, toKnowledgeItem, withAuthor } from "./items"
import { isInSpace, resolveSpace, spaceHandlerSchema, writeSpaceSecurity } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import { KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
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
    url: "/websites/update",
    config: { security: writeSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "updateKnowledgeWebsite",
      summary: "Change the title and URL of a website of a knowledge space",
      body: {
        type: "object",
        properties: {
          handler: spaceHandlerSchema,
          itemId: { type: "number" },
          // at least one non-whitespace character
          title: { type: "string", maxLength: 255, pattern: "\\S" },
          // http(s) only, as on creation: the frontend opens it
          url: { type: "string", maxLength: MAX_WEBSITE_URL_LENGTH, pattern: WEBSITE_URL_PATTERN },
        },
        required: ["handler", "itemId", "title", "url"],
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

      const { itemId, url } = req.body
      const title = req.body.title.trim()
      const item = await knowledgeItemsService.get(itemId)
      if (!item || !isInSpace(item, space) || item.type !== KNOWLEDGE_ITEM_TYPE.WEBSITE) {
        return reply.status(404).send({ message: `Website ${itemId} not found` })
      }

      // queued as a change, for when websites are indexed
      await knowledgeItemsService.update(itemId, { title, url, ...markForIndexing() })
      const updated = await knowledgeItemsService.getOrFail(itemId, { with: withAuthor })

      return reply.send(toKnowledgeItem(updated))
    },
  })
}
