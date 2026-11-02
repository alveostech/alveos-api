import { knowledgeArticleSchema } from "./schema"
import { MAX_ARTICLE_CONTENT_LENGTH, toKnowledgeArticle } from "./items"
import { isInSpace, resolveSpace, spaceHandlerSchema, writeSpaceSecurity } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import { KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import service from "$utils/service"

const knowledgeFoldersService = service("knowledgeFolders")
const knowledgeItemsService = service("knowledgeItems")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/articles/create",
    config: { security: writeSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "createKnowledgeArticle",
      summary: "Write a Markdown article in a knowledge space",
      body: {
        type: "object",
        properties: {
          handler: spaceHandlerSchema,
          // null (or omitted) for an article at the root of the space
          folderId: { type: ["number", "null"] },
          // at least one non-whitespace character
          title: { type: "string", maxLength: 255, pattern: "\\S" },
          // Markdown source; at least one non-whitespace character
          content: { type: "string", maxLength: MAX_ARTICLE_CONTENT_LENGTH, pattern: "\\S" },
          // true: only those who write the space see it, until it's published (default false)
          isDraft: { type: "boolean" },
        },
        required: ["handler", "title", "content"],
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

      const folderId = req.body.folderId ?? null
      const { content } = req.body
      const title = req.body.title.trim()

      if (folderId !== null) {
        const folder = await knowledgeFoldersService.get(folderId)
        if (!folder || !isInSpace(folder, space)) {
          return reply.status(404).send({ message: `Folder ${folderId} not found` })
        }
      }

      const author = req.user ? { id: req.user.id, name: req.user.name } : null
      const item = await knowledgeItemsService.insert({
        ...space,
        folderId,
        type: KNOWLEDGE_ITEM_TYPE.ARTICLE,
        title,
        authorId: author?.id ?? null,
        content,
        isDraft: req.body.isDraft ?? false,
      })

      return reply.send(toKnowledgeArticle({ ...item, content, author }))
    },
  })
}
