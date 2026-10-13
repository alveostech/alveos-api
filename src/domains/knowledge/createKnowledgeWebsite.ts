import { knowledgeItemSchema } from "./schema"
import { MAX_WEBSITE_URL_LENGTH, WEBSITE_URL_PATTERN, toKnowledgeItem } from "./items"
import { isInSpace, resolveSpace, spaceHandlerSchema, writeSpaceSecurity } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import { KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import service from "$utils/service"

const knowledgeFoldersService = service("knowledgeFolders")
const knowledgeItemsService = service("knowledgeItems")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/websites/create",
    config: { security: writeSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "createKnowledgeWebsite",
      summary: "Add a website (a reference to its URL) to a knowledge space",
      body: {
        type: "object",
        properties: {
          handler: spaceHandlerSchema,
          // null (or omitted) for a website at the root of the space
          folderId: { type: ["number", "null"] },
          // at least one non-whitespace character
          title: { type: "string", maxLength: 255, pattern: "\\S" },
          url: { type: "string", maxLength: MAX_WEBSITE_URL_LENGTH, pattern: WEBSITE_URL_PATTERN },
        },
        required: ["handler", "title", "url"],
      },
      response: {
        200: knowledgeItemSchema,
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
      const { url } = req.body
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
        type: KNOWLEDGE_ITEM_TYPE.WEBSITE,
        title,
        authorId: author?.id ?? null,
        url,
      })

      return reply.send(toKnowledgeItem({ ...item, author }))
    },
  })
}
