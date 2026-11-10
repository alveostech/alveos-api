import { departmentSummarySchema } from "./schema"
import { departmentIssueCounts } from "$domains/issues/counts"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import service from "$utils/service"
import { SortableField } from "$utils/drizzle/CrudMixin"

const departmentsService = service("departments")

const SORTABLE_FIELDS = ["name", "creationTimestamp"] as const
type DepartmentsSorter = SortableField<"departmentsTable">
export const SORTER_ENUM = SORTABLE_FIELDS.flatMap(field => [field, `-${field}`]) as DepartmentsSorter[]

type ListOrganizationDepartmentsInput = {
  organizationId: number
  page?: number
  nItems?: number
  sorter?: DepartmentsSorter
  /** The archived ones instead of the others. */
  archived?: boolean
}

/** A page of an organization's departments, with member count, admins and issue counts; shared by the route and the MCP tool. */
export const listOrganizationDepartments = async({ organizationId, page, nItems, sorter, archived = false }: ListOrganizationDepartmentsInput) => {
  const { items, pagination } = await departmentsService.paginatedList(
    {
      where: { organizationId, archivedAt: archived ? { isNotNull: true } : { isNull: true } },
      page,
      nItems,
      orderBy: sorter ? [sorter] : undefined,
    },
    {
      with: {
        departmentUsers: {
          columns: { role: true },
          with: {
            organizationUser: {
              columns: { blocked: true },
              with: { user: { columns: { id: true, name: true } } },
            },
          },
        },
      },
    },
  )

  const issueCounts = await departmentIssueCounts(items.map(({ id }) => id))
  const departments = items.map(({ departmentUsers, ...department }) => {
    const activeMembers = departmentUsers.flatMap(({ role, organizationUser }) =>
      organizationUser && !organizationUser.blocked ? [{ role, user: organizationUser.user }] : [],
    )
    const admins = activeMembers
      .filter(({ role }) => role === DEPARTMENT_USER_ROLE.ADMIN)
      .map(({ user }) => user)
    return { ...department, memberCount: activeMembers.length, admins, issueCounts: issueCounts.get(department.id) ?? { open: 0, total: 0 } }
  })

  return { items: departments, pagination }
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list-by-organization",
    config: {
      security: requireRole(
        USER_ROLE.ORGANIZATION_ADMIN,
        USER_ROLE.STAFF_ACCOUNT,
      ),
    },
    schema: {
      tags: ["departments"],
      operationId: "listOrganizationDepartments",
      summary: "Get an organization's departments (the archived ones with archived: true), with their member count and admins",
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
          // true: the archived departments instead of the others
          archived: { type: "boolean" },
        },
        required: ["handler"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            items: { type: "array", items: departmentSummarySchema },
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
      const { page, nItems, sorter, archived } = req.body
      return reply.send(await listOrganizationDepartments({ organizationId: req.body.handler.targetOrganizationId, page, nItems, sorter, archived }))
    },
  })
}
