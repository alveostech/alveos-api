import { dismissAction } from "./actions"
import { assistantActionSchema } from "./actions/view"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/actions/dismiss",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["assistant"],
      operationId: "dismissAssistantAction",
      summary: "Dismiss an action the assistant proposed: it will never happen",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetOrganizationId: { type: "number" } },
            required: ["targetOrganizationId"],
          },
          actionId: { type: "number" },
        },
        required: ["handler", "actionId"],
      },
      response: {
        200: assistantActionSchema,
        404: messageSchema,
        // already confirmed or dismissed
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      if (!req.user) {
        return reply.status(404).send({ message: `Action ${req.body.actionId} not found` })
      }
      const result = await dismissAction({ user: req.user, organizationId: req.body.handler.targetOrganizationId }, req.body.actionId)
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
