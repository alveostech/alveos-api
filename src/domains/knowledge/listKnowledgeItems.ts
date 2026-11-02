import { knowledgeItemSchema } from "./schema"
import { ITEMS_SORTER_ENUM, listedItemsWhere, publishedItemsWhere, toKnowledgeItem, withAuthor } from "./items"
import { isInSpace, readSpaceSecurity, resolveSpace, spaceHandlerSchema, spaceWhere, writesSpace } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import service from "$utils/service"

const knowledgeFoldersService = service("knowledgeFolders")
const knowledgeItemsService = service("knowledgeItems")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/items/list",
    config: { security: readSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "listKnowledgeItems",
      summary: "List the items directly inside a folder (or the root) of a knowledge space",
      body: {
        type: "object",
        properties: {
          handler: spaceHandlerSchema,
          // null (or omitted) for the root of the space
          folderId: { type: ["number", "null"] },
          page: { type: "number" },
          nItems: { type: "number" },
          sorter: { type: "string", enum: ITEMS_SORTER_ENUM },
        },
        required: ["handler"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            items: { type: "array", items: knowledgeItemSchema },
            pagination: {
              type: "object",
              properties: {
                page: { type: "number" },
                totalPages: { type: "number" },
                totalItems: { type: "number" },
                nItems: { type: "number" },
              },
              required: ["page", "totalPages", "totalItems", "nItems"],
            },
          },
          required: ["items", "pagination"],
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

      const folderId = req.body.folderId ?? null
      const { page, nItems, sorter } = req.body

      if (folderId !== null) {
        const folder = await knowledgeFoldersService.get(folderId)
        if (!folder || !isInSpace(folder, space)) {
          return reply.status(404).send({ message: `Folder ${folderId} not found` })
        }
      }

      const { items, pagination } = await knowledgeItemsService.paginatedList(
        {
          where: {
            ...spaceWhere(space),
            folderId: folderId ?? { isNull: true },
            // drafts only for those who write the space
            ...await writesSpace(req.user, req.body.handler) ? listedItemsWhere : publishedItemsWhere,
          },
          page,
          nItems,
          orderBy: sorter ? [sorter] : undefined,
        },
        { with: withAuthor },
      )

      return reply.send({ items: items.map(toKnowledgeItem), pagination })
    },
  })
}
