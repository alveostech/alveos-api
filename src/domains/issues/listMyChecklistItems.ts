import { myChecklistItemSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_STATUS_KIND } from "$types/issues"
import { requireAuth } from "$utils/auth/securityHook"
import service from "$utils/service"

const issueChecklistItemsService = service("issueChecklistItems")

/**
 * A page of the open items `userId` owns, soonest due first and those with no due date last. Items
 * of closed issues are left out, and come back if the issue reopens. Only departments they still
 * belong to (unblocked) count, like listMyIssues. Shared by the route and the MCP tool.
 */
export const listMyChecklistItems = async({ userId, page, nItems }: { userId: number, page?: number, nItems?: number }) => {
  const { items, pagination } = await issueChecklistItemsService.paginatedList(
    {
      where: {
        assigneeId: userId,
        doneAt: { isNull: true as const },
        issue: {
          status: { kind: { ne: ISSUE_STATUS_KIND.DONE } },
          department: { departmentUsers: { organizationUser: { userId, blocked: false } } },
        },
      },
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

  return {
    items: items.map(({ issue, ...item }) => ({
      ...item,
      issue: { id: issue.id, title: issue.title, key: `${issue.department.issuePrefix}-${issue.number}` },
    })),
    pagination,
  }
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
      },
    },
    handler: async(req, reply) => reply.send(await listMyChecklistItems({ userId: req.user?.id ?? 0, ...req.body })),
  })
}
