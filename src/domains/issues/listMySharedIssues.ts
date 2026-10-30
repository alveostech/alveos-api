import { mySharedIssueSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { requireAuth } from "$utils/auth/securityHook"
import service from "$utils/service"

const issueSharesService = service("issueShares")

const PERSON_COLUMNS = { id: true, name: true, avatarColor: true } as const

/**
 * A page of the issues shared with `userId`, newest first, in organizations they still belong to
 * (unblocked): the same condition the `ISSUE_SHARED` role checks. Shared by the route and the MCP tool.
 */
export const listMySharedIssues = async({ userId, page, nItems }: { userId: number, page?: number, nItems?: number }) => {
  const { items, pagination } = await issueSharesService.paginatedList(
    {
      where: { userId, issue: { department: { organization: { organizationUsers: { userId, blocked: false } } } } },
      page,
      nItems,
      orderBy: ["-creationTimestamp", "-id"],
    },
    {
      columns: { id: true, creationTimestamp: true },
      with: {
        sharedBy: { columns: PERSON_COLUMNS },
        issue: {
          columns: { id: true, title: true, number: true },
          with: { department: { columns: { id: true, name: true, issuePrefix: true } } },
        },
      },
    },
  )

  return {
    items: items.map(({ issue, ...share }) => ({
      ...share,
      issue: {
        id: issue.id,
        title: issue.title,
        key: `${issue.department.issuePrefix}-${issue.number}`,
        department: { id: issue.department.id, name: issue.department.name },
      },
    })),
    pagination,
  }
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/shares/list-mine",
    config: { security: requireAuth() },
    schema: {
      tags: ["issues"],
      operationId: "listMySharedIssues",
      summary: "List the issues shared with me, newest first",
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
            items: { type: "array", items: mySharedIssueSchema },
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
    handler: async(req, reply) => reply.send(await listMySharedIssues({ userId: req.user?.id ?? 0, ...req.body })),
  })
}
