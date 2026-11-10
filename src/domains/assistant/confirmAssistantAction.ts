import { confirmAction } from "./actions"
import { issueProposalSchema } from "./actions/issueActions"
import { assistantActionSchema } from "./actions/view"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/actions/confirm",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["assistant"],
      operationId: "confirmAssistantAction",
      summary: "Do an action the assistant proposed, as the person is now: their permissions are checked again. "
        + "A create-issue proposal can be confirmed with the person's edits (`issue`): a refusal then leaves it proposed",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetOrganizationId: { type: "number" } },
            required: ["targetOrganizationId"],
          },
          actionId: { type: "number" },
          // CREATE_ISSUE only: the whole issue as the person edited it, in place of what was proposed
          issue: issueProposalSchema,
        },
        required: ["handler", "actionId"],
      },
      response: {
        // a refusal when it runs (permissions, a row gone meanwhile) is a 200 with status FAILED and its error;
        // with `issue`, it's one of the errors below, and the action stays proposed
        200: assistantActionSchema,
        400: messageSchema,
        403: messageSchema,
        404: messageSchema,
        // already confirmed or dismissed
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      if (!req.user) {
        return reply.status(404).send({ message: `Action ${req.body.actionId} not found` })
      }
      const result = await confirmAction({ user: req.user, organizationId: req.body.handler.targetOrganizationId }, req.body.actionId, req.body.issue)
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
