import { knowledgeArticleSchema } from "./schema"
import { MAX_ARTICLE_CONTENT_LENGTH, toKnowledgeArticle, withAuthor } from "./items"
import { type KnowledgeSpace, isInSpace, resolveSpace, spaceHandlerSchema, writeSpaceSecurity } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import { KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"
import { markForIndexing } from "$utils/knowledgeIndex/status"

const knowledgeItemsService = service("knowledgeItems")

/** Rewrites an article of the space, queueing it for indexing; shared by the route and the assistant. */
export const updateKnowledgeArticle = async({ space, itemId, title, content, isDraft }: {
  space: KnowledgeSpace
  itemId: number
  title: string
  content: string
  /** Omitted: unchanged. */
  isDraft?: boolean
}) => {
  const item = await knowledgeItemsService.get(itemId)
  if (!item || !isInSpace(item, space) || item.type !== KNOWLEDGE_ITEM_TYPE.ARTICLE) {
    return fail(404, `Article ${itemId} not found`)
  }

  await knowledgeItemsService.update(itemId, { title: title.trim(), content, ...isDraft === undefined ? {} : { isDraft }, ...markForIndexing() })
  const updated = await knowledgeItemsService.getOrFail(itemId, { with: withAuthor })

  return ok(toKnowledgeArticle({ ...updated, content }))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/articles/update",
    config: { security: writeSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "updateKnowledgeArticle",
      summary: "Edit the title and content of an article of a knowledge space",
      body: {
        type: "object",
        properties: {
          handler: spaceHandlerSchema,
          itemId: { type: "number" },
          // at least one non-whitespace character
          title: { type: "string", maxLength: 255, pattern: "\\S" },
          // Markdown source; at least one non-whitespace character
          content: { type: "string", maxLength: MAX_ARTICLE_CONTENT_LENGTH, pattern: "\\S" },
          // false publishes a draft, true takes the article back to draft; omitted: unchanged
          isDraft: { type: "boolean" },
        },
        required: ["handler", "itemId", "title", "content"],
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

      const { itemId, title, content, isDraft } = req.body
      const result = await updateKnowledgeArticle({ space, itemId, title, content, isDraft })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
