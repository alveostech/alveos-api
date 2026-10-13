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
    url: "/folders/create",
    config: { security: writeSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "createKnowledgeFolder",
      summary: "Create a folder in a knowledge space",
      body: {
        type: "object",
        properties: {
          handler: spaceHandlerSchema,
          // null (or omitted) for a folder at the root of the space
          parentId: { type: ["number", "null"] },
          // at least one non-whitespace character
          name: { type: "string", maxLength: 255, pattern: "\\S" },
        },
        required: ["handler", "name"],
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

      const parentId = req.body.parentId ?? null
      const name = req.body.name.trim()

      if (parentId !== null) {
        const parent = await knowledgeFoldersService.get(parentId)
        if (!parent || !isInSpace(parent, space)) {
          return reply.status(404).send({ message: `Folder ${parentId} not found` })
        }
      }

      // sibling names are unique, case-insensitively
      const siblings = await knowledgeFoldersService.list({
        where: { ...spaceWhere(space), parentId: parentId ?? { isNull: true } },
        columns: { name: true },
      })
      if (siblings.some(sibling => sibling.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
        return reply.status(409).send({ message: "A folder with this name already exists here" })
      }

      const folder = await knowledgeFoldersService.insert({ ...space, parentId, name })

      return reply.send(folder)
    },
  })
}
