import { knowledgeFolderSchema } from "./schema"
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
    url: "/folders/rename",
    config: { security: writeSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "renameKnowledgeFolder",
      summary: "Rename a folder of a knowledge space",
      body: {
        type: "object",
        properties: {
          handler: spaceHandlerSchema,
          folderId: { type: "number" },
          // at least one non-whitespace character
          name: { type: "string", maxLength: 255, pattern: "\\S" },
        },
        required: ["handler", "folderId", "name"],
      },
      response: {
        200: knowledgeFolderSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const space = await resolveSpace(req.body.handler)
      if (!space) {
        return reply.status(404).send({ message: "Knowledge space not found" })
      }

      const { folderId } = req.body
      const name = req.body.name.trim()

      const folder = await knowledgeFoldersService.get(folderId)
      if (!folder || !isInSpace(folder, space)) {
        return reply.status(404).send({ message: `Folder ${folderId} not found` })
      }

      // sibling names are unique, case-insensitively
      const siblings = await knowledgeFoldersService.list({
        where: { ...spaceWhere(space), parentId: folder.parentId ?? { isNull: true } },
        columns: { id: true, name: true },
      })
      if (siblings.some(sibling => sibling.id !== folderId && sibling.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
        return reply.status(409).send({ message: "A folder with this name already exists here" })
      }

      await knowledgeFoldersService.update(folderId, { name })
      const updated = await knowledgeFoldersService.getOrFail(folderId)

      return reply.send(updated)
    },
  })
}
