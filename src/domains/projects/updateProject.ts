import { PROJECT_DATE_SCHEMA, datesInOrder, projectDatesError, projectHandlerSchema } from "./projects"
import { getProject } from "./getProject"
import { projectSummarySchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { PROJECT_STATUS } from "$types/projects"
import { USER_ROLE } from "$types/roles"
import { fail } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const projectsService = service("projects")

type ProjectChanges = {
  name?: string
  description?: string
  startDate?: string | null
  endDate?: string | null
  status?: PROJECT_STATUS
}

/** Changes a project (only what's given; the lead department never changes); shared by the route and the MCP tool. */
export const updateProject = async({ projectId, userId, ...changes }: { projectId: number, userId: number } & ProjectChanges) => {
  const project = await projectsService.get(projectId)
  if (!project) {
    return fail(404, `Project ${projectId} not found`)
  }
  const { startDate = project.startDate, endDate = project.endDate } = changes
  if (!datesInOrder(startDate, endDate)) {
    return fail(400, projectDatesError)
  }

  await projectsService.update(projectId, { ...changes, name: changes.name?.trim() })
  return getProject({ projectId, userId })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/update",
    config: { security: requireRole(USER_ROLE.PROJECT_ADMIN) },
    schema: {
      tags: ["projects"],
      operationId: "updateProject",
      summary: "Rename, describe, date, complete, archive or restore a project",
      body: {
        type: "object",
        properties: {
          handler: projectHandlerSchema,
          // at least one non-whitespace character
          name: { type: "string", maxLength: 255, pattern: "\\S" },
          description: { type: "string", maxLength: 5000 },
          startDate: PROJECT_DATE_SCHEMA,
          endDate: PROJECT_DATE_SCHEMA,
          status: { type: "string", enum: [PROJECT_STATUS.ACTIVE, PROJECT_STATUS.COMPLETED, PROJECT_STATUS.ARCHIVED] },
        },
        required: ["handler"],
      },
      response: {
        200: projectSummarySchema,
        400: messageSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...changes } = req.body
      const result = await updateProject({ projectId: handler.targetProjectId, userId: req.user?.id ?? 0, ...changes })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
