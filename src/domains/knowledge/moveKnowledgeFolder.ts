import { knowledgeFolderSchema } from "./schema"
import { descendantFolderIds } from "./folders"
import { isInSpace, resolveSpace, spaceHandlerSchema, spaceWhere, writeSpaceSecurity } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import service from "$utils/service"

const knowledgeFoldersService = service("knowledgeFolders")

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
    url: "/folders/move",
    config: { security: writeSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "moveKnowledgeFolder",
      summary: "Move a folder, with everything inside it, under another folder (or the root) of its knowledge space",
      body: {
        type: "object",
        properties: {
          handler: spaceHandlerSchema,
          folderId: { type: "number" },
          // null for the root of the space
          parentId: { type: ["number", "null"] },
        },
        required: ["handler", "folderId", "parentId"],
      },
      response: {
        200: knowledgeFolderSchema,
        400: messageSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const space = await resolveSpace(req.body.handler)
      if (!space) {
        return reply.status(404).send({ message: "Knowledge space not found" })
      }

      const { folderId, parentId } = req.body
      const folder = await knowledgeFoldersService.get(folderId)
      if (!folder || !isInSpace(folder, space)) {
        return reply.status(404).send({ message: `Folder ${folderId} not found` })
      }

      const spaceFolders = await knowledgeFoldersService.list({ where: spaceWhere(space), columns: { id: true, parentId: true, name: true } })
      if (parentId !== null) {
        if (!spaceFolders.some(({ id }) => id === parentId)) {
          return reply.status(404).send({ message: `Folder ${parentId} not found` })
        }
        // into itself or one of its subfolders would detach the whole branch from the tree
        if (descendantFolderIds(spaceFolders, folderId).includes(parentId)) {
          return reply.status(400).send({ message: "A folder can't move inside itself" })
        }
      }

      // sibling names are unique, case-insensitively: the destination's too
      const name = folder.name.toLocaleLowerCase()
      if (spaceFolders.some(sibling => sibling.id !== folderId && sibling.parentId === parentId && sibling.name.toLocaleLowerCase() === name)) {
        return reply.status(409).send({ message: "A folder with this name already exists there" })
      }

      await knowledgeFoldersService.update(folderId, { parentId })
      return reply.send(await knowledgeFoldersService.getOrFail(folderId))
    },
  })
}
