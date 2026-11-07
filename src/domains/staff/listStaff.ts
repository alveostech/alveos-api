import { paginationSchema, staffMemberSchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { ACCOUNT_ROLE } from "$types/users"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import { SortableField } from "$utils/drizzle/CrudMixin"
import { buildFilters, filtersBodySchema, textField, type FilterField, type StructuredFilter } from "$utils/drizzle/filters"
import service from "$utils/service"

const usersService = service("users")

const SORTABLE_FIELDS = ["name", "email", "creationTimestamp"] as const
type StaffSorter = SortableField<"usersTable">
export const SORTER_ENUM = SORTABLE_FIELDS.flatMap(field => [field, `-${field}`]) as StaffSorter[]

const STAFF_FILTER_FIELDS: Record<string, FilterField> = {
  name: textField("name"),
  email: textField("email"),
}

type ListStaffInput = {
  page?: number
  nItems?: number
  sorter?: StaffSorter
  filters?: StructuredFilter[]
}

/** A page of the Alveos staff, pending invites included (`accountCompleted: false`). */
export const listStaff = async({ page, nItems, sorter = "name", filters = [] }: ListStaffInput) => {
  const conditions = buildFilters(filters, STAFF_FILTER_FIELDS)
  if (!conditions) {
    return fail(400, "A filter doesn't fit its field")
  }

  const { items, pagination } = await usersService.paginatedList({
    where: { role: ACCOUNT_ROLE.STAFF, AND: conditions },
    page,
    nItems,
    orderBy: [sorter, sorter.startsWith("-") ? "-id" : "id"],
  })

  return ok({
    items: items.map(({ id, name, email, avatarColor, accountCompleted, blocked, creationTimestamp }) => (
      { id, name, email, avatarColor, accountCompleted, blocked, creationTimestamp }
    )),
    pagination,
  })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "listStaff",
      summary: "Get the Alveos staff, pending invites included",
      body: {
        type: "object",
        properties: {
          page: { type: "number" },
          nItems: { type: "number" },
          sorter: { type: "string", enum: SORTER_ENUM },
          filters: filtersBodySchema(["name", "email"]),
        },
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            items: { type: "array", items: staffMemberSchema },
            pagination: paginationSchema,
          },
          required: ["items", "pagination"],
        },
        400: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await listStaff(req.body)
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
