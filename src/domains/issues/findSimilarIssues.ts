import { similarIssuesFor, similarIssuesResponseSchema } from "./similar"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { issueText } from "$utils/issueIndex/worker"
import { textVector } from "$utils/issueIndex/search"
import service from "$utils/service"

const departmentsService = service("departments")

/**
 * The department's issues closest to an issue being written: possible duplicates, before creating it.
 * Empty if the text can't be embedded, so creating an issue never depends on it.
 */
export const findSimilarIssues = async({ departmentId, userId, title, description }: {
  departmentId: number
  userId: number
  title: string
  description: string
}) => {
  const department = await departmentsService.get(departmentId)
  if (!department) {
    return { items: [] }
  }
  const usage = { organizationId: department.organizationId, userId }
  const vector = await textVector(issueText({ title, description }), usage).catch((error: unknown) => {
    console.error("Possible duplicates lookup failed", error)
    return null
  })
  return { items: await similarIssuesFor({ vector, departmentId, userId }) }
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/find-similar",
    // those who create issues in the department
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issues"],
      operationId: "findSimilarIssues",
      summary: "The department's issues closest in meaning to a title and description, e.g. possible duplicates of an issue being written",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetDepartmentId: { type: "number" } },
            required: ["targetDepartmentId"],
          },
          title: { type: "string", maxLength: 255, pattern: "\\S" },
          description: { type: "string", maxLength: 10000 },
        },
        required: ["handler", "title"],
      },
      response: {
        200: similarIssuesResponseSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await findSimilarIssues({
        departmentId: req.body.handler.targetDepartmentId,
        userId: req.user?.id ?? 0,
        title: req.body.title,
        description: req.body.description ?? "",
      })
      return reply.send(result)
    },
  })
}
