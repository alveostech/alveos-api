import { departmentUserPublicSchema } from "./schema"
import { openAssignedCounts } from "$domains/issues/counts"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"
import { SortableField } from "$utils/drizzle/CrudMixin"

const usersService = service("users")

const SORTABLE_FIELDS = ["name", "email", "creationTimestamp"] as const
type DepartmentUsersSorter = SortableField<"usersTable">
export const SORTER_ENUM = SORTABLE_FIELDS.flatMap(field => [field, `-${field}`]) as DepartmentUsersSorter[]

type ListDepartmentUsersInput = {
  departmentId: number
  page?: number
  nItems?: number
  sorter?: DepartmentUsersSorter
}

/** A page of a department's users, with their department role and open issues there; shared by the route and the MCP tool. */
export const listDepartmentUsers = async({ departmentId, page, nItems, sorter }: ListDepartmentUsersInput) => {
  const { items, pagination } = await usersService.paginatedList(
    {
      where: { organizationUsers: { departmentUsers: { departmentId } } },
      page,
      nItems,
      orderBy: sorter ? [sorter] : undefined,
    },
    {
      with: {
        organizationUsers: {
          columns: { blocked: true },
          with: { departmentUsers: { where: { departmentId }, columns: { role: true } } },
        },
      },
    },
  )

  const users = items.flatMap(({ organizationUsers, passwordHash: _passwordHash, blocked: _accountBlocked, ...publicUser }) => {
    // the organization membership that holds this department's membership
    const organizationUser = organizationUsers.find(({ departmentUsers }) => departmentUsers.length > 0)
    const membership = organizationUser?.departmentUsers[0]
    if (!organizationUser || !membership) {
      return []
    }
    return [{ ...publicUser, role: membership.role, blocked: organizationUser.blocked }]
  })
  const openIssues = await openAssignedCounts(users.map(({ id }) => id), { departmentId })

  return { items: users.map(user => ({ ...user, openIssueCount: openIssues.get(user.id) ?? 0 })), pagination }
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list-users",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["departments"],
      operationId: "listDepartmentUsers",
      summary: "Get the users belonging to a department, with their membership role",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: {
              targetDepartmentId: { type: "number" },
            },
            required: ["targetDepartmentId"],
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
            items: { type: "array", items: departmentUserPublicSchema },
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
      const { page, nItems, sorter } = req.body
      return reply.send(await listDepartmentUsers({ departmentId: req.body.handler.targetDepartmentId, page, nItems, sorter }))
    },
  })
}
