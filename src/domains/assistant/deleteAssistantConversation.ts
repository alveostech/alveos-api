import { deleteConversation } from "./conversations"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/conversations/delete",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["assistant"],
      operationId: "deleteAssistantConversation",
      summary: "Delete one of my saved conversations with the assistant, with its files",
      description: "Actions still proposed in it are dismissed; the issues and articles already made stay.",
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
        200: { type: "object", properties: { id: { type: "number" } }, required: ["id"] },
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, conversationId } = req.body
      const result = await deleteConversation({ userId: req.user?.id ?? 0, organizationId: handler.targetOrganizationId }, conversationId)
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
