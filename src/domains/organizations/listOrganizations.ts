import { organizationSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"

const organizationsService = service("organizations")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list",
    config: {
      security: requireRole(USER_ROLE.STAFF_ACCOUNT),
    },
    schema: {
      tags: ["organizations"],
      operationId: "listOrganizations",
      summary: "Get all organizations",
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
