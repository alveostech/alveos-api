import { offTriage } from "./fields"
import { ISSUES_PAGE_RESPONSE_SCHEMA, ISSUE_FILTERS_BODY_SCHEMA, SORTER_ENUM, listIssues } from "./listDepartmentIssues"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { issuesTable } from "$schemas/IssuesTable"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { issueInReachOf, issueVisibleTo } from "$utils/auth/issueVisibility"
import { isOrganizationAdmin, requireRole } from "$utils/auth/securityHook"
import type { StructuredFilter } from "$utils/drizzle/filters"
import type { SortableField } from "$utils/drizzle/CrudMixin"

/**
 * A page of the issues `userId` can open in an organization, without those waiting for triage. Its
 * admins reach every department; anyone else reaches their own (unblocked), their projects and what
 * was shared with them, less the project issues hidden from them. The scope comes from `userId`, never from the request. Shared by the route and the MCP tool.
 */
export const listOrganizationIssues = async({ organizationId, userId, ...input }: {
  organizationId: number
  userId: number
  page?: number
  nItems?: number
  sorter?: SortableField<"issuesTable">
  filters?: StructuredFilter[]
}) => {
  const isAdmin = await isOrganizationAdmin(userId, organizationId)
  return listIssues(
    {
      // an archived department's issues are read on its own board, not in the organization's listings
      department: { organizationId, archivedAt: { isNull: true } },
      RAW: table => offTriage(table as typeof issuesTable),
      ...(!isAdmin && {
        AND: [
          issueVisibleTo(userId),
          {
            OR: [
              issueInReachOf(userId),
              { shares: { userId } },
            ],
          },
        ],
      }),
    },
    input,
  )
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list-by-organization",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER) },
    schema: {
      tags: ["issues"],
      operationId: "listOrganizationIssues",
      summary: "List the issues I can open in an organization, across its departments",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetOrganizationId: { type: "number" } },
            required: ["targetOrganizationId"],
          },
          page: { type: "number" },
          nItems: { type: "number" },
          sorter: { type: "string", enum: SORTER_ENUM },
          filters: ISSUE_FILTERS_BODY_SCHEMA,
        },
        required: ["handler"],
      },
      response: {
        200: ISSUES_PAGE_RESPONSE_SCHEMA,
        400: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      const result = await listOrganizationIssues({ organizationId: handler.targetOrganizationId, userId: req.user?.id ?? 0, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
