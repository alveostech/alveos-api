import { departmentSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"
import { SortableField } from "$utils/drizzle/CrudMixin"

const departmentsService = service("departments")

const SORTABLE_FIELDS = ["name", "creationTimestamp"] as const
type DepartmentsSorter = SortableField<"departmentsTable">
const SORTER_ENUM = SORTABLE_FIELDS.flatMap(field => [field, `-${field}`]) as DepartmentsSorter[]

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
      summary: "Get all departments for an organization",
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
            items: { type: "array", items: departmentSchema },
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

      const result = await departmentsService.paginatedList({
        where: { organizationId: targetOrganizationId },
        page,
        nItems,
        orderBy: sorter ? [sorter] : undefined,
      })

      return reply.send(result)
    },
  })
}
