import { issueMentionSchema } from "./schema"
import { excerptOf } from "./conversation"
import { JsonSchemaFastifyInstance } from "$types"
import { issueInReachOf } from "$utils/auth/issueVisibility"
import { requireAuth } from "$utils/auth/securityHook"
import service from "$utils/service"

const issueMentionsService = service("issueMentions")

const PERSON_COLUMNS = { id: true, name: true, avatarColor: true } as const

/** Mentions of `userId` on issues of departments and projects they still belong to (unblocked), like listMyIssues. */
const myMentionsWhere = (userId: number) => ({
  userId,
  issue: issueInReachOf(userId),
})

/**
 * A page of the messages that mentioned `userId`, newest first, with how many are unread in all.
 * `unread` keeps only the unread ones. Shared by the route and the MCP tool.
 */
export const listMyMentions = async({ userId, page, nItems, unread = false }: {
  userId: number
  page?: number
  nItems?: number
  unread?: boolean
}) => {
  const where = myMentionsWhere(userId)
  const [{ items, pagination }, unreadCount] = await Promise.all([
    issueMentionsService.paginatedList(
      {
        where: unread ? { ...where, readTimestamp: { isNull: true as const } } : where,
        page,
        nItems,
        orderBy: ["-creationTimestamp", "-id"],
      },
      {
        columns: { id: true, readTimestamp: true, creationTimestamp: true },
        with: {
          issue: {
            columns: { id: true, title: true, number: true },
            with: { department: { columns: { id: true, name: true, issuePrefix: true } } },
          },
          message: {
            columns: { id: true, body: true, internal: true },
            with: { author: { columns: PERSON_COLUMNS } },
          },
        },
      },
    ),
    issueMentionsService.count({ where: { ...where, readTimestamp: { isNull: true as const } } }),
  ])

  return {
    items: items.map(({ issue, message, ...mention }) => ({
      ...mention,
      issue: {
        id: issue.id,
        title: issue.title,
        key: `${issue.department.issuePrefix}-${issue.number}`,
        department: { id: issue.department.id, name: issue.department.name },
      },
      message: { id: message.id, internal: message.internal, excerpt: excerptOf(message.body), author: message.author },
    })),
    pagination,
    unreadCount,
  }
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/mentions/list-mine",
    config: { security: requireAuth() },
    schema: {
      tags: ["issues"],
      operationId: "listMyMentions",
      summary: "List the messages that mentioned me, newest first",
      body: {
        type: "object",
        properties: {
          page: { type: "number" },
          nItems: { type: "number" },
          unread: { type: "boolean" },
        },
      },
      response: {
        200: {
          type: "object",
          properties: {
            items: { type: "array", items: issueMentionSchema },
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
            // across every page, whatever `unread` is
            unreadCount: { type: "number" },
          },
          required: ["items", "pagination", "unreadCount"],
        },
      },
    },
    handler: async(req, reply) => reply.send(await listMyMentions({ userId: req.user?.id ?? 0, ...req.body })),
  })
}
