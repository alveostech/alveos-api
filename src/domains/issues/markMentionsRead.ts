import { JsonSchemaFastifyInstance } from "$types"
import { requireAuth } from "$utils/auth/securityHook"
import service from "$utils/service"

const issueMentionsService = service("issueMentions")

/**
 * Marks `userId`'s mentions as read; someone else's, or ones already read, are left alone.
 * Returns how many changed. Shared by the route and the MCP tool.
 */
export const markMentionsRead = async({ userId, mentionIds }: { userId: number, mentionIds: number[] }) => {
  if (mentionIds.length === 0) {
    return { updated: 0 }
  }
  const unread = await issueMentionsService.list({
    where: { id: { in: [...new Set(mentionIds)] }, userId, readTimestamp: { isNull: true } },
    columns: { id: true },
  })
  if (unread.length === 0) {
    return { updated: 0 }
  }
  const updated = await issueMentionsService.update(unread.map(({ id }) => id), { readTimestamp: new Date() })
  return { updated }
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/mentions/mark-read",
    config: { security: requireAuth() },
    schema: {
      tags: ["issues"],
      operationId: "markMentionsRead",
      summary: "Mark some of my mentions as read",
      body: {
        type: "object",
        properties: {
          mentionIds: { type: "array", maxItems: 100, items: { type: "number" } },
        },
        required: ["mentionIds"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            updated: { type: "number" },
          },
          required: ["updated"],
        },
      },
    },
    handler: async(req, reply) => reply.send(await markMentionsRead({ userId: req.user?.id ?? 0, ...req.body })),
  })
}
