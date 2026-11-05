import { assistantConversationListItemSchema, listConversations } from "./conversationViews"
import { findConversation } from "./conversations"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { MAX_ASSISTANT_CONVERSATION_TITLE_LENGTH } from "$schemas/AssistantConversationsTable"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const conversationsService = service("assistantConversations")

export const renameConversation = async(owner: { userId: number, organizationId: number }, conversationId: number, title: string) => {
  const name = title.trim()
  if (!name) {
    return fail(400, "The title can't be empty")
  }
  if (!await findConversation(owner, conversationId)) {
    return fail(404, `Conversation ${conversationId} not found`)
  }
  // not a question: the conversation keeps its place in the history
  await conversationsService.update(conversationId, { title: name })
  const [renamed] = await listConversations(owner, { id: conversationId })
  return renamed ? ok(renamed) : fail(404, `Conversation ${conversationId} not found`)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/conversations/rename",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["assistant"],
      operationId: "renameAssistantConversation",
      summary: "Rename one of my saved conversations with the assistant",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetOrganizationId: { type: "number" } },
            required: ["targetOrganizationId"],
          },
          conversationId: { type: "number" },
          title: { type: "string", minLength: 1, maxLength: MAX_ASSISTANT_CONVERSATION_TITLE_LENGTH },
        },
        required: ["handler", "conversationId", "title"],
      },
      response: {
        200: assistantConversationListItemSchema,
        400: messageSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, conversationId, title } = req.body
      const result = await renameConversation({ userId: req.user?.id ?? 0, organizationId: handler.targetOrganizationId }, conversationId, title)
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
