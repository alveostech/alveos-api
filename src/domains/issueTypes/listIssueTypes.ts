import { issueTypeListItemSchema } from "./schema"
import { listTypes } from "./types"
import { countIssuesBy } from "$domains/issues/issues"
import { departmentHandlerSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"

/** A department's issue types, archived ones included, with how many issues use each; shared by the route and the MCP tool. */
export const listIssueTypes = async({ departmentId }: { departmentId: number }) => {
  const [types, counts] = await Promise.all([listTypes(departmentId), countIssuesBy("typeId", departmentId)])
  return types.map(type => ({ ...type, issueCount: counts.get(type.id) ?? 0 }))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issueTypes"],
      operationId: "listIssueTypes",
      summary: "List a department's issue types, archived ones included",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
        },
        required: ["handler"],
      },
      response: {
        200: { type: "array", items: issueTypeListItemSchema },
      },
    },
    handler: async(req, reply) => {
      return reply.send(await listIssueTypes({ departmentId: req.body.handler.targetDepartmentId }))
    },
  })
}
