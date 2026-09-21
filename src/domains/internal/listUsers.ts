import { userWithOrganizationsSchema } from "$domains/users/schema"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"
import { JsonSchemaFastifyInstance } from "$types"
import service from "$utils/service"

const usersService = service("users")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/users/list",
    schema: {
      tags: ["internal"],
      operationId: "internalListUsers",
      summary: "[dev] Search/filter users, with their organization memberships",
      body: {
        type: "object",
        properties: {
          page: { type: "number" },
          search: { type: "string" },
          organizationId: { type: "number" },
          organizationRole: { type: "string", enum: Object.values(ORGANIZATION_USER_ROLE) },
        },
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            items: { type: "array", items: userWithOrganizationsSchema },
            pagination: {
              type: "object",
              properties: {
                page: { type: "number" },
                totalPages: { type: "number" },
                totalItems: { type: "number" },
                nItems: { type: "number" },
              },
              required: ["page", "totalPages", "totalItems", "nItems"],
            },
          },
          required: ["items", "pagination"],
        },
      },
    },
    handler: async(req, reply) => {
      const { page, search, organizationId, organizationRole } = req.body

      const where = {
        ...(search ? { OR: [{ name: { ilike: `%${search}%` } }, { email: { ilike: `%${search}%` } }] } : {}),
        ...(organizationId || organizationRole
          ? {
            organizationUsers: {
              ...(organizationId ? { organizationId } : {}),
              ...(organizationRole ? { role: organizationRole } : {}),
            },
          }
          : {}),
      }

      const result = await usersService.paginatedList(
        { page, where },
        {
          with: {
            organizationUsers: {
              with: {
                organization: true,
                departmentUsers: { with: { department: true } },
              },
            },
          },
        },
      )

      return reply.send(result)
    },
  })
}
