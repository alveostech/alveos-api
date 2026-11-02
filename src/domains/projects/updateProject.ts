import { PROJECT_DATE_SCHEMA, PROJECT_ROLE_SCHEMA, datesInOrder, projectDatesError, projectHandlerSchema } from "./projects"
import { getProject } from "./getProject"
import { projectSummarySchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { PROJECT_ISSUE_SHARERS, PROJECT_MEMBER_MANAGERS, PROJECT_STATUS, PROJECT_USER_ROLE } from "$types/projects"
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
  manageMembers?: PROJECT_MEMBER_MANAGERS
  defaultRole?: PROJECT_USER_ROLE
  wholeDepartment?: boolean
  shareIssues?: PROJECT_ISSUE_SHARERS
  showProjectName?: boolean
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

  // archiving starts the time an org admin has to restore it
  const archivedAt = changes.status === undefined || changes.status === project.status
    ? {}
    : { archivedAt: changes.status === PROJECT_STATUS.ARCHIVED ? new Date() : null }
  await projectsService.update(projectId, { ...changes, ...archivedAt, name: changes.name?.trim() })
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
      summary: "Change a project's details, status and access settings",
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
          manageMembers: { type: "string", enum: [PROJECT_MEMBER_MANAGERS.ADMINS, PROJECT_MEMBER_MANAGERS.MEMBERS] },
          defaultRole: PROJECT_ROLE_SCHEMA,
          wholeDepartment: { type: "boolean" },
          shareIssues: { type: "string", enum: [PROJECT_ISSUE_SHARERS.ADMINS, PROJECT_ISSUE_SHARERS.MEMBERS, PROJECT_ISSUE_SHARERS.EVERYONE] },
          showProjectName: { type: "boolean" },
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
