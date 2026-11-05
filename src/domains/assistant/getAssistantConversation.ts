import { assistantConversationSchema, getConversation } from "./conversationViews"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/conversations/get",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["assistant"],
      operationId: "getAssistantConversation",
      summary: "One of my saved conversations with the assistant: its questions and answers, files, actions and the issues proposed",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetOrganizationId: { type: "number" } },
            required: ["targetOrganizationId"],
          },
          conversationId: { type: "number" },
        },
        required: ["handler", "conversationId"],
      },
      response: {
        200: assistantConversationSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, conversationId } = req.body
      const conversation = await getConversation({ userId: req.user?.id ?? 0, organizationId: handler.targetOrganizationId }, conversationId)
      if (!conversation) {
        return reply.status(404).send({ message: `Conversation ${conversationId} not found` })
      }
      return reply.send(conversation)
    },
  })
}
