import { paginationSchema, staffAuditEntrySchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { STAFF_AUDIT_ACTION } from "$types/staff"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import { buildFilters, dateField, enumField, filtersBodySchema, idField, type FilterField, type StructuredFilter } from "$utils/drizzle/filters"
import service from "$utils/service"

const staffAuditLogService = service("staffAuditLog")

const AUDIT_FILTER_FIELDS: Record<string, FilterField> = {
  action: enumField("action", Object.values(STAFF_AUDIT_ACTION)),
  actor: idField("actorId", { nullable: true }),
  targetUser: idField("targetUserId", { nullable: true }),
  targetOrganization: idField("targetOrganizationId", { nullable: true }),
  date: dateField("creationTimestamp"),
}

type ListStaffAuditLogInput = {
  page?: number
  nItems?: number
  filters?: StructuredFilter[]
}

/** A page of the staff audit log, newest first: who on the staff did what, to whom. */
export const listStaffAuditLog = async({ page, nItems, filters = [] }: ListStaffAuditLogInput) => {
  const conditions = buildFilters(filters, AUDIT_FILTER_FIELDS)
  if (!conditions) {
    return fail(400, "A filter doesn't fit its field")
  }

  const { items, pagination } = await staffAuditLogService.paginatedList(
    { where: { AND: conditions }, page, nItems, orderBy: ["-creationTimestamp", "-id"] },
    {
      with: {
        actor: { columns: { id: true, name: true } },
        targetUser: { columns: { id: true, name: true, email: true } },
        targetOrganization: { columns: { id: true, name: true } },
      },
    },
  )

  return ok({
    items: items.map(({ actorId: _actorId, targetUserId: _targetUserId, targetOrganizationId: _targetOrganizationId, ...entry }) => entry),
    pagination,
  })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/audit-log/list",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "listStaffAuditLog",
      summary: "Get the staff audit log, newest first",
      body: {
        type: "object",
        properties: {
          page: { type: "number" },
          nItems: { type: "number" },
          filters: filtersBodySchema(["action", "actor", "targetUser", "targetOrganization", "date"]),
        },
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            items: { type: "array", items: staffAuditEntrySchema },
            pagination: paginationSchema,
          },
          required: ["items", "pagination"],
        },
        400: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await listStaffAuditLog(req.body)
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
