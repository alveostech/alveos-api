import { organizationUserPublicSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"
import { SortableField } from "$utils/drizzle/CrudMixin"

const usersService = service("users")

const SORTABLE_FIELDS = ["name", "email", "creationTimestamp"] as const
type UsersSorter = SortableField<"usersTable">
const SORTER_ENUM = SORTABLE_FIELDS.flatMap(field => [field, `-${field}`]) as UsersSorter[]

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list-users",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["organizations"],
      operationId: "listOrganizationUsers",
      summary: "Get the users belonging to an organization, with their membership role",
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
          page: { type: "number" },
          nItems: { type: "number" },
          sorter: { type: "string", enum: SORTER_ENUM },
        },
        required: ["handler"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            items: { type: "array", items: organizationUserPublicSchema },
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
      const { targetOrganizationId } = req.body.handler
      const { page, nItems, sorter } = req.body

      const { items, pagination } = await usersService.paginatedList(
        {
          where: { organizationUsers: { organizationId: targetOrganizationId } },
          page,
          nItems,
          orderBy: sorter ? [sorter] : undefined,
        },
        {
          with: { organizationUsers: { where: { organizationId: targetOrganizationId }, columns: { role: true } } },
        },
      )

      const users = items.flatMap(({ organizationUsers, passwordHash: _passwordHash, ...publicUser }) => {
        const membership = organizationUsers[0]
        if (!membership) {
          return []
        }
        return [{ ...publicUser, role: membership.role }]
      })

      return reply.send({ items: users, pagination })
    },
  })
}
