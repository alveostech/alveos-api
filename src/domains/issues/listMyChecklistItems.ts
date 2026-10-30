import { ISSUE_FILTER_FIELDS } from "./listDepartmentIssues"
import { myChecklistItemSchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_STATUS_KIND } from "$types/issues"
import { fail, ok } from "$utils/actionResult"
import { issueInReachOf } from "$utils/auth/issueVisibility"
import { requireAuth } from "$utils/auth/securityHook"
import { buildFilters, filtersBodySchema, type FilterField, type StructuredFilter } from "$utils/drizzle/filters"
import service from "$utils/service"

const issueChecklistItemsService = service("issueChecklistItems")

/** A filter on the item's issue. */
const onIssue = (field: FilterField): FilterField => filter => {
  const condition = field(filter)
  return condition && { issue: condition }
}

const CHECKLIST_FILTER_FIELDS: Record<string, FilterField> = {
  department: onIssue(ISSUE_FILTER_FIELDS.department as FilterField),
  priority: onIssue(ISSUE_FILTER_FIELDS.priority as FilterField),
}

/**
 * A page of the open items `userId` owns, soonest due first and those with no due date last. Items
 * of closed issues are left out, and come back if the issue reopens. Only departments they still
 * belong to (unblocked) count, like listMyIssues. Shared by the route and the MCP tool.
 */
export const listMyChecklistItems = async({ userId, page, nItems, filters = [] }: {
  userId: number
  page?: number
  nItems?: number
  filters?: StructuredFilter[]
}) => {
  const conditions = buildFilters(filters, CHECKLIST_FILTER_FIELDS)
  if (!conditions) {
    return fail(400, "A filter doesn't fit its field")
  }

  const { items, pagination } = await issueChecklistItemsService.paginatedList(
    {
      where: {
        assigneeId: userId,
        doneAt: { isNull: true as const },
        issue: {
          status: { kind: { ne: ISSUE_STATUS_KIND.DONE } },
          ...issueInReachOf(userId),
        },
        AND: conditions,
      } as NonNullable<Parameters<typeof issueChecklistItemsService.paginatedList>[0]["where"]>,
      page,
      nItems,
      orderBy: ["due", "id"],
    },
    {
      columns: { id: true, text: true, due: true, reminder: true },
      with: {
        issue: {
          columns: { id: true, title: true, number: true },
          with: { department: { columns: { issuePrefix: true } } },
        },
      },
    },
  )

  return ok({
    items: items.map(({ issue, ...item }) => ({
      ...item,
      issue: { id: issue.id, title: issue.title, key: `${issue.department.issuePrefix}-${issue.number}` },
    })),
    pagination,
  })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/checklist/list-mine",
    config: { security: requireAuth() },
    schema: {
      tags: ["issues"],
      operationId: "listMyChecklistItems",
      summary: "List the open checklist items I own, across my departments",
      body: {
        type: "object",
        properties: {
          page: { type: "number" },
          nItems: { type: "number" },
          filters: filtersBodySchema(["department", "priority"]),
        },
      },
      response: {
        200: {
          type: "object",
          properties: {
            items: { type: "array", items: myChecklistItemSchema },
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
        400: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await listMyChecklistItems({ userId: req.user?.id ?? 0, ...req.body })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
