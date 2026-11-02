import { issueHandlerSchema } from "./issues"
import { similarIssuesFor, similarIssuesResponseSchema } from "./similar"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"
import { issueText } from "$utils/issueIndex/worker"
import { issueVector, textVector } from "$utils/issueIndex/search"

const issuesService = service("issues")
const departmentsService = service("departments")

/**
 * The department's issues most like this one (e.g. how it was solved before), that the user may see.
 * An issue not indexed yet is embedded on the spot. Empty if the text can't be embedded.
 */
export const listSimilarIssues = async({ departmentId, issueId, userId }: { departmentId: number, issueId: number, userId: number }) => {
  const [issue] = await issuesService.list({ where: { id: issueId, departmentId }, columns: { title: true, description: true }, limit: 1 })
  if (!issue) {
    return fail(404, `Issue ${issueId} not found`)
  }
  const department = await departmentsService.getOrFail(departmentId)
  const usage = { organizationId: department.organizationId, userId }
  const vector = await issueVector(issueId) ?? await textVector(issueText(issue), usage).catch((error: unknown) => {
    console.error(`Similar issues for issue ${issueId} failed`, error)
    return null
  })
  return ok({ items: await similarIssuesFor({ vector, departmentId, userId, excludeIssueId: issueId }) })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/similar",
    // whoever sees the issue; the similar ones only for those who reach the department
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.ISSUE_SHARED, USER_ROLE.PROJECT_ISSUE) },
    schema: {
      tags: ["issues"],
      operationId: "listSimilarIssues",
      summary: "The department's issues closest in meaning to an issue, e.g. the same problem solved before",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
        },
        required: ["handler", "issueId"],
      },
      response: {
        200: similarIssuesResponseSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const departmentId = await resolveTargetDepartmentId(req.body.handler)
      if (!departmentId || !req.user) {
        return reply.status(404).send({ message: `Issue ${req.body.issueId} not found` })
      }
      const result = await listSimilarIssues({ departmentId, issueId: req.body.issueId, userId: req.user.id })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
