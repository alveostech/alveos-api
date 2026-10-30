import { issueTypeListItemSchema } from "./schema"
import { listTypes } from "./types"
import { countIssuesBy } from "$domains/issues/issues"
import { departmentHandlerSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"

const issueTypeFieldsService = service("issueTypeFields")

/** A department's issue types, archived ones included, with how many issues use each and their fields; shared by the route and the MCP tool. */
export const listIssueTypes = async({ departmentId }: { departmentId: number }) => {
  const [types, counts, fields] = await Promise.all([
    listTypes(departmentId),
    countIssuesBy("typeId", departmentId),
    issueTypeFieldsService.list({ where: { type: { departmentId } }, columns: { typeId: true, fieldId: true, required: true } }),
  ])
  return types.map(type => ({
    ...type,
    issueCount: counts.get(type.id) ?? 0,
    fields: fields.filter(field => field.typeId === type.id).map(({ fieldId, required }) => ({ fieldId, required })),
  }))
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
