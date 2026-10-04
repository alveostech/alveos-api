import { descendantFolderIds } from "./folders"
import { listedItemsWhere } from "./items"
import { isInSpace, readSpaceSecurity, resolveSpace, spaceHandlerSchema, spaceWhere } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import service from "$utils/service"

const knowledgeFoldersService = service("knowledgeFolders")
const knowledgeItemsService = service("knowledgeItems")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/folders/count-contents",
    config: { security: readSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "countKnowledgeFolderContents",
      // what deleting the folder would take with it
      summary: "Count the folders and items anywhere inside a folder of a knowledge space",
      body: {
        type: "object",
        properties: {
          handler: spaceHandlerSchema,
          folderId: { type: "number" },
        },
        required: ["handler", "folderId"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            folders: { type: "number" },
            items: { type: "number" },
          },
          required: ["folders", "items"],
          additionalProperties: false,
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

      const { folderId } = req.body

      const folder = await knowledgeFoldersService.get(folderId)
      if (!folder || !isInSpace(folder, space)) {
        return reply.status(404).send({ message: `Folder ${folderId} not found` })
      }

      const spaceFolders = await knowledgeFoldersService.list({ where: spaceWhere(space), columns: { id: true, parentId: true } })
      const folderIds = descendantFolderIds(spaceFolders, folderId)
      const items = await knowledgeItemsService.count({ where: { folderId: { in: folderIds }, ...listedItemsWhere } })

      // the folder itself isn't part of its contents
      return reply.send({ folders: folderIds.length - 1, items })
    },
  })
}
