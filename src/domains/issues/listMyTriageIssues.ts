import { triageIssueSchema } from "./schema"
import { missingFieldsOf, needsTriage } from "./fields"
import { ISSUE_WITH, toListItem } from "./issues"
import { departmentHandlerSchema } from "$domains/issueStatuses/statuses"
import { issuesTable } from "$schemas/IssuesTable"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { issueVisibleTo } from "$utils/auth/issueVisibility"
import { requireAuth, requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const issuesService = service("issues")

/**
 * A page of the issues waiting for triage in `userId`'s departments, oldest first: the customer has
 * waited longest. Only departments they still belong to (unblocked) count, like listMyIssues.
 * Shared by the route and the MCP tool.
 */
export const listMyTriageIssues = async({ userId, page, nItems }: { userId: number, page?: number, nItems?: number }) => {
  const { items, pagination } = await issuesService.paginatedList(
    {
      where: {
        department: { archivedAt: { isNull: true }, departmentUsers: { organizationUser: { userId, blocked: false } } },
        RAW: table => needsTriage(table as typeof issuesTable),
        AND: [issueVisibleTo(userId)],
      },
      page,
      nItems,
      orderBy: ["openedAt", "id"],
    },
    { with: ISSUE_WITH },
  )
  const missing = await missingFieldsOf(items)
  return {
    items: items.map(item => ({ ...toListItem(item), missingFields: missing.get(item.id) ?? [] })),
    pagination,
  }
}

/** How many of a department's issues wait for triage; shared by the route and the MCP tool. */
export const countDepartmentTriageIssues = async({ departmentId, userId }: { departmentId: number, userId: number }) => ({
  count: await issuesService.count({
    where: { departmentId, RAW: table => needsTriage(table as typeof issuesTable), AND: [issueVisibleTo(userId)] },
  }),
})

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/triage/list-mine",
    config: { security: requireAuth() },
    schema: {
      tags: ["issues"],
      operationId: "listMyTriageIssues",
      summary: "List the issues waiting for triage in my departments, oldest first",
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
            items: { type: "array", items: triageIssueSchema },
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
    handler: async(req, reply) => reply.send(await listMyTriageIssues({ userId: req.user?.id ?? 0, ...req.body })),
  })

  server.route({
    method: "POST",
    url: "/triage/count",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issues"],
      operationId: "countDepartmentTriageIssues",
      summary: "Count the issues waiting for triage in a department",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
        },
        required: ["handler"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            count: { type: "number" },
          },
          required: ["count"],
        },
      },
    },
    handler: async(req, reply) => reply.send(await countDepartmentTriageIssues({ departmentId: req.body.handler.targetDepartmentId, userId: req.user?.id ?? 0 })),
  })
}
