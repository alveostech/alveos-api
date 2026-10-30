import { ISSUES_PAGE_RESPONSE_SCHEMA, ISSUE_FILTERS_BODY_SCHEMA, SORTER_ENUM, listIssues } from "./listDepartmentIssues"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { issueInReachOf } from "$utils/auth/issueVisibility"
import { requireAuth } from "$utils/auth/securityHook"
import type { StructuredFilter } from "$utils/drizzle/filters"
import type { SortableField } from "$utils/drizzle/CrudMixin"

/**
 * A page of the issues assigned to `userId`, across their departments and projects. Only those they
 * still belong to (unblocked) count: an assignment left behind in a department they left stays hidden.
 * Shared by the route and the MCP tool.
 */
export const listMyIssues = ({ userId, ...input }: {
  userId: number
  page?: number
  nItems?: number
  sorter?: SortableField<"issuesTable">
  filters?: StructuredFilter[]
}) =>
  listIssues(
    { assigneeId: userId, ...issueInReachOf(userId) },
    input,
  )

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list-mine",
    config: { security: requireAuth() },
    schema: {
      tags: ["issues"],
      operationId: "listMyIssues",
      summary: "List the issues assigned to me, across my departments",
      body: {
        type: "object",
        properties: {
          page: { type: "number" },
          nItems: { type: "number" },
          sorter: { type: "string", enum: SORTER_ENUM },
          filters: ISSUE_FILTERS_BODY_SCHEMA,
        },
      },
      response: {
        200: ISSUES_PAGE_RESPONSE_SCHEMA,
        400: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await listMyIssues({ userId: req.user?.id ?? 0, ...req.body })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
