import { knowledgeArticleSchema } from "./schema"
import { toKnowledgeArticle, withAuthor } from "./items"
import { isInSpace, readSpaceSecurity, resolveSpace, spaceHandlerSchema, writesSpace } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import { KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import service from "$utils/service"

const knowledgeItemsService = service("knowledgeItems")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/articles/get",
    config: { security: readSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "getKnowledgeArticle",
      summary: "Get an article of a knowledge space, with its content",
      body: {
        type: "object",
        properties: {
          handler: spaceHandlerSchema,
          itemId: { type: "number" },
        },
        required: ["handler", "itemId"],
      },
      response: {
        200: knowledgeArticleSchema,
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

      const item = await knowledgeItemsService.get(itemId, { with: withAuthor })
      const hidden = item?.isDraft === true && !await writesSpace(req.user, req.body.handler)
      if (!item || !isInSpace(item, space) || item.type !== KNOWLEDGE_ITEM_TYPE.ARTICLE || item.content === null || hidden) {
        return reply.status(404).send({ message: `Article ${itemId} not found` })
      }

      return reply.send(toKnowledgeArticle({ ...item, content: item.content }))
    },
  })
}
