import { knowledgeItemSchema } from "./schema"
import { toKnowledgeItem, withAuthor } from "./items"
import { isInSpace, resolveSpace, spaceHandlerSchema, writeSpaceSecurity } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import service from "$utils/service"

const knowledgeFoldersService = service("knowledgeFolders")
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
    url: "/items/move",
    config: { security: writeSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "moveKnowledgeItem",
      summary: "Move an item to another folder (or the root) of its knowledge space; never to another space, which would change who sees it",
      body: {
        type: "object",
        properties: {
          handler: spaceHandlerSchema,
          itemId: { type: "number" },
          // null for the root of the space
          folderId: { type: ["number", "null"] },
        },
        required: ["handler", "itemId", "folderId"],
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

      const { itemId, folderId } = req.body
      const item = await knowledgeItemsService.get(itemId)
      if (!item || !isInSpace(item, space)) {
        return reply.status(404).send({ message: `Item ${itemId} not found` })
      }
      if (folderId !== null) {
        const folder = await knowledgeFoldersService.get(folderId)
        if (!folder || !isInSpace(folder, space)) {
          return reply.status(404).send({ message: `Folder ${folderId} not found` })
        }
      }

      // the folder doesn't change the item's passages: no re-indexing
      await knowledgeItemsService.update(itemId, { folderId })
      const moved = await knowledgeItemsService.getOrFail(itemId, { with: withAuthor })

      return reply.send(toKnowledgeItem(moved))
    },
  })
}
