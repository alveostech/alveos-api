import { organizationSchema } from "$domains/organizations/schema"
import { JsonSchemaFastifyInstance } from "$types"
import service from "$utils/service"

const organizationsService = service("organizations")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/organizations/list",
    schema: {
      tags: ["internal"],
      operationId: "internalListOrganizations",
      summary: "[dev] Get all organizations",
      body: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      response: {
        200: {
          type: "array",
          items: organizationSchema,
        },
      },
    },
    handler: async(_req, reply) => {
      const organizations = await organizationsService.list()
      return reply.send(organizations)
    },
  })
}
