import { MAX_CONVERSATIONS_PER_PAGE, assistantConversationListItemSchema, listConversations } from "./conversationViews"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/conversations/list",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["assistant"],
      operationId: "listAssistantConversations",
      summary: "My saved conversations with the assistant, the latest first",
      description: `At most ${MAX_CONVERSATIONS_PER_PAGE} per call: the next ones with \`offset\`. \`search\` matches the title or the name of a file sent, ignoring case.`,
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetOrganizationId: { type: "number" } },
            required: ["targetOrganizationId"],
          },
          search: { type: "string", maxLength: 200 },
          offset: { type: "number", minimum: 0 },
        },
        required: ["handler"],
      },
      response: {
        200: { type: "array", items: assistantConversationListItemSchema },
      },
    },
    handler: async(req, reply) => {
      const { handler, search, offset } = req.body
      return reply.send(await listConversations({ userId: req.user?.id ?? 0, organizationId: handler.targetOrganizationId }, { search, offset }))
    },
  })
}
