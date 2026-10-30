import { PROJECT_WITH, projectHandlerSchema, toProjectSummaries } from "./projects"
import { projectSummarySchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const projectsService = service("projects")

/** One project, for `userId`; shared by the route and the MCP tool. */
export const getProject = async({ projectId, userId }: { projectId: number, userId: number }) => {
  const [project] = await projectsService.list({ where: { id: projectId }, with: PROJECT_WITH, limit: 1 })
  const [summary] = project ? await toProjectSummaries([project], userId) : []
  return summary ? ok(summary) : fail(404, `Project ${projectId} not found`)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/get",
    config: { security: requireRole(USER_ROLE.PROJECT_MEMBER) },
    schema: {
      tags: ["projects"],
      operationId: "getProject",
      summary: "Get a project",
      body: {
        type: "object",
        properties: { handler: projectHandlerSchema },
        required: ["handler"],
      },
      response: {
        200: projectSummarySchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await getProject({ projectId: req.body.handler.targetProjectId, userId: req.user?.id ?? 0 })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
