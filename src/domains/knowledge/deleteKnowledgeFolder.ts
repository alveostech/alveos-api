import { descendantFolderIds } from "./folders"
import { documentsBucket } from "./items"
import { isInSpace, resolveSpace, spaceHandlerSchema, spaceWhere, writeSpaceSecurity } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import { KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import service from "$utils/service"

const knowledgeFoldersService = service("knowledgeFolders")
const knowledgeItemsService = service("knowledgeItems")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/folders/delete",
    config: { security: writeSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "deleteKnowledgeFolder",
      summary: "Delete a folder of a knowledge space, with every folder and item inside it",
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
            id: { type: "number" },
          },
          required: ["id"],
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

      // collect the subtree's document files before the rows go away
      const spaceFolders = await knowledgeFoldersService.list({ where: spaceWhere(space), columns: { id: true, parentId: true } })
      const documents = await knowledgeItemsService.list({
        where: {
          folderId: { in: descendantFolderIds(spaceFolders, folderId) },
          type: KNOWLEDGE_ITEM_TYPE.DOCUMENT,
        },
        columns: { s3Key: true },
      })

      // subfolders and items go with it (onDelete: "cascade")
      await knowledgeFoldersService.delete(folderId)

      // after the DB delete: a failure here leaves an orphaned file, never a row pointing to a missing one
      await Promise.allSettled(documents.flatMap(({ s3Key }) => s3Key ? [documentsBucket.bucket.deleteObject(s3Key)] : []))

      return reply.send({ id: folderId })
    },
  })
}
