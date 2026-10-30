import { listSharedWith } from "./shares"
import { findIssueInDepartment, isAssignable, issueHandlerSchema, recordEvents } from "./issues"
import { issueSharedWithSchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_EVENT_KIND } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { PROJECT_ISSUE_SHARERS } from "$types/projects"
import { getProjectRoles, requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"

const issuesService = service("issues")
const issueSharesService = service("issueShares")
const departmentsService = service("departments")
const organizationUsersService = service("organizationUsers")
const projectsService = service("projects")

/** Whether `userId` can share the project's issues, by the project's setting; supervision always can. */
const canShareInProject = async(userId: number, projectId: number) => {
  const project = await projectsService.getOrFail(projectId)
  if (project.shareIssues === PROJECT_ISSUE_SHARERS.EVERYONE) {
    return true
  }
  const roles = await getProjectRoles(userId, projectId)
  return roles.includes(project.shareIssues === PROJECT_ISSUE_SHARERS.ADMINS ? USER_ROLE.PROJECT_ADMIN : USER_ROLE.PROJECT_MEMBER)
}

/**
 * Shares an issue with someone in its organization, outside its department, who can then read it
 * and comment. Sharing it twice changes nothing. Shared by the route and the MCP tool.
 */
export const shareIssue = async({ actorId, departmentId, issueId, userId }: {
  actorId: number
  departmentId: number
  issueId: number
  userId: number
}) => {
  const issue = await findIssueInDepartment(departmentId, issueId)
  if (!issue) {
    return fail(404, `Issue ${issueId} not found`)
  }
  if (issue.projectId && !(await canShareInProject(actorId, issue.projectId))) {
    return fail(403, "This project doesn't let you share its issues")
  }
  const { organizationId } = await departmentsService.getOrFail(departmentId)
  const [membership] = await organizationUsersService.list({ where: { organizationId, userId, blocked: false }, limit: 1 })
  if (!membership) {
    return fail(400, "An issue can only be shared with someone in its organization")
  }
  if (await isAssignable(departmentId, userId)) {
    return fail(400, "This person is already in the issue's department")
  }

  const [existing] = await issueSharesService.list({ where: { issueId, userId }, limit: 1 })
  if (!existing) {
    await transaction(async() => {
      await issueSharesService.insert({ issueId, userId, sharedById: actorId })
      await recordEvents(issueId, actorId, [{ kind: ISSUE_EVENT_KIND.SHARED, payload: { userId } }])
      await issuesService.update(issueId, { updateTimestamp: new Date() })
    })
  }

  return ok({ sharedWith: await listSharedWith(issueId) })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/shares/create",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issues"],
      operationId: "shareIssue",
      summary: "Share an issue with someone outside its department",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
          userId: { type: "number" },
        },
        required: ["handler", "issueId", "userId"],
      },
      response: {
        200: issueSharedWithSchema,
        400: messageSchema,
        403: messageSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(handler)
      if (!departmentId) {
        return reply.status(404).send({ message: `Issue ${input.issueId} not found` })
      }
      const result = await shareIssue({ actorId: req.user?.id ?? 0, departmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
