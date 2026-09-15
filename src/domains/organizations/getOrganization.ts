import { organizationSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"

const organizationsService = service("organizations")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/get",
    config: {
      security: requireRole(
        USER_ROLE.ORGANIZATION_MEMBER,
        USER_ROLE.STAFF_ACCOUNT,
      ),
    },
    schema: {
      tags: ["organizations"],
      operationId: "getOrganization",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: {
              targetOrganizationId: { type: "number" },
            },
            required: ["targetOrganizationId"],
          },
        },
        required: ["handler"],
      },
      summary: "Get organization by id",
      response: {
        200: organizationSchema,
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
      const { targetOrganizationId } = req.body.handler
      const organization = await organizationsService.get(targetOrganizationId)

      if (!organization) {
        reply.status(404).send({ message: `Organization ${targetOrganizationId} not found` })
        return
      }

      return reply.send(organization)
    },
  })
}
