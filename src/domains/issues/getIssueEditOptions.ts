import { issueHandlerSchema } from "./issues"
import { listDepartmentIssueLabels } from "./listDepartmentIssueLabels"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const issuesService = service("issues")
const issueStatusesService = service("issueStatuses")
const organizationUsersService = service("organizationUsers")

/**
 * What an issue's properties can be set to: its department's statuses and labels, and who can be
 * assigned it, the department's people and the project's. Someone in the project may not be in the
 * department, so they get these here. Shared by the route and the MCP tool.
 */
export const getIssueEditOptions = async({ departmentId, issueId }: { departmentId: number, issueId: number }) => {
  const [issue] = await issuesService.list({ where: { id: issueId, departmentId }, columns: { projectId: true }, limit: 1 })
  if (!issue) {
    return fail(404, `Issue ${issueId} not found`)
  }
  const inProject = issue.projectId ? [{ projectMembers: { projectId: issue.projectId } }] : []
  const [statuses, memberships, labels] = await Promise.all([
    issueStatusesService.list({ where: { departmentId }, columns: { id: true, name: true, kind: true } }),
    organizationUsersService.list({
      where: { blocked: false, OR: [{ departmentUsers: { departmentId } }, ...inProject] },
      columns: {},
      with: { user: { columns: { id: true, name: true } } },
    }),
    listDepartmentIssueLabels({ departmentId }),
  ])
  const people = memberships
    .flatMap(({ user }) => (user ? [user] : []))
    .sort((a, b) => a.name.localeCompare(b.name))
  return ok({ statuses, people, labels })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/edit-options",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.PROJECT_ISSUE) },
    schema: {
      tags: ["issues"],
      operationId: "getIssueEditOptions",
      summary: "Get what an issue's status, assignee and labels can be set to",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
        },
        required: ["handler", "issueId"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            statuses: {
              type: "array",
              items: {
                type: "object",
                properties: { id: { type: "number" }, name: { type: "string" }, kind: { type: "string", enum: ["OPEN", "WAITING", "DONE"] } },
                required: ["id", "name", "kind"],
              },
            },
            people: {
              type: "array",
              items: {
                type: "object",
                properties: { id: { type: "number" }, name: { type: "string" } },
                required: ["id", "name"],
              },
            },
            labels: { type: "array", items: { type: "string" } },
          },
          required: ["statuses", "people", "labels"],
        },
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(req.body.handler)
      if (!departmentId) {
        return reply.status(404).send({ message: `Issue ${req.body.issueId} not found` })
      }
      const result = await getIssueEditOptions({ departmentId, issueId: req.body.issueId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
