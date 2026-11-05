import { findIssueInDepartment, issueHandlerSchema } from "./issues"
import { SOURCE_SECURITY, issueSourceSchema, listSourcesOf } from "./sourceViews"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { resolveTargetDepartmentId } from "$utils/auth/securityHook"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/sources/list",
    config: { security: SOURCE_SECURITY },
    schema: {
      tags: ["issues"],
      operationId: "listIssueSources",
      summary: "List an issue's sources, oldest first, with their reviews and what they applied",
      description: "Poll it while a source is PROCESSING: its review runs in the background.",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
        },
        required: ["handler", "issueId"],
      },
      response: {
        200: { type: "array", items: issueSourceSchema },
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, issueId } = req.body
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(handler)
      if (!departmentId || !await findIssueInDepartment(departmentId, issueId)) {
        return reply.status(404).send({ message: `Issue ${issueId} not found` })
      }
      return reply.send(await listSourcesOf(issueId))
    },
  })
}
