import { knowledgeArticleSchema } from "./schema"
import { MAX_ARTICLE_CONTENT_LENGTH, toKnowledgeArticle } from "./items"
import { type KnowledgeSpace, isInSpace, resolveSpace, spaceHandlerSchema, writeSpaceSecurity } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import { KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const knowledgeFoldersService = service("knowledgeFolders")
const knowledgeItemsService = service("knowledgeItems")

/** Writes an article in a space, in one of its folders or at its root; shared by the route and the assistant. */
export const createKnowledgeArticle = async({ space, folderId, title, content, isDraft, author }: {
  space: KnowledgeSpace
  folderId: number | null
  title: string
  content: string
  isDraft: boolean
  author: { id: number, name: string } | null
}) => {
  if (folderId !== null) {
    const folder = await knowledgeFoldersService.get(folderId)
    if (!folder || !isInSpace(folder, space)) {
      return fail(404, `Folder ${folderId} not found`)
    }
  }

  const item = await knowledgeItemsService.insert({
    ...space,
    folderId,
    type: KNOWLEDGE_ITEM_TYPE.ARTICLE,
    title: title.trim(),
    authorId: author?.id ?? null,
    content,
    isDraft,
  })

  return ok(toKnowledgeArticle({ ...item, content, author }))
}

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

      const result = await createKnowledgeArticle({
        space,
        folderId: req.body.folderId ?? null,
        title: req.body.title,
        content: req.body.content,
        isDraft: req.body.isDraft ?? false,
        author: req.user ? { id: req.user.id, name: req.user.name } : null,
      })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
