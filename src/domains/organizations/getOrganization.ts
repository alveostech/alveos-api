import { organizationSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"

const organizationsService = service("organizations")

/** An organization by id; shared by the route and the MCP tool. */
export const getOrganization = async(organizationId: number) => {
  const organization = await organizationsService.get(organizationId)
  return organization ? ok(organization) : fail(404, `Organization ${organizationId} not found`)
}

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
      const result = await getOrganization(req.body.handler.targetOrganizationId)
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
