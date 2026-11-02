import { projectHandlerSchema } from "./projects"
import { listProjectKnowledge, projectKnowledgeSchema } from "./knowledge"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/knowledge",
    config: { security: requireRole(USER_ROLE.PROJECT_MEMBER) },
    schema: {
      tags: ["projects"],
      operationId: "listProjectKnowledge",
      summary: "The knowledge items a project links that the user can read, and how many others it links",
      body: {
        type: "object",
        properties: { handler: projectHandlerSchema },
        required: ["handler"],
      },
      response: {
        200: projectKnowledgeSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await listProjectKnowledge({ projectId: req.body.handler.targetProjectId, userId: req.user?.id ?? 0 })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
