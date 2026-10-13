import { knowledgeFolderSchema } from "./schema"
import { readSpaceSecurity, resolveSpace, spaceHandlerSchema, spaceWhere } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import service from "$utils/service"

const knowledgeFoldersService = service("knowledgeFolders")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/folders/list",
    config: { security: readSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "listKnowledgeFolders",
      // not paginated: the explorer's tree needs every folder of the space at once
      summary: "List every folder of a knowledge space",
      body: {
        type: "object",
        properties: {
          handler: spaceHandlerSchema,
        },
        required: ["handler"],
      },
      response: {
        200: { type: "array", items: knowledgeFolderSchema },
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

      const folders = await knowledgeFoldersService.list({ where: spaceWhere(space), orderBy: { name: "asc" } })

      return reply.send(folders)
    },
  })
}
