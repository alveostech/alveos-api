import { issueStatusSchema } from "./schema"
import { departmentHandlerSchema, listStatuses, messageSchema } from "./statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import { ISSUE_STATUS_KIND } from "$types/issues"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"

const issueStatusesService = service("issueStatuses")

/** Adds a status at the end of the department's board; shared by the route and the MCP tool. */
export const createIssueStatus = async({ departmentId, name: rawName, kind }: {
  departmentId: number
  name: string
  kind: ISSUE_STATUS_KIND
}) => {
  const name = rawName.trim()

  const statuses = await listStatuses(departmentId)
  if (statuses.some(status => status.name === name)) {
    return fail(409, "A status with this name already exists")
  }

  return ok(await issueStatusesService.insert({ departmentId, name, kind, position: statuses.length }))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/create",
    // department admins configure their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issueStatuses"],
      operationId: "createIssueStatus",
      summary: "Add an issue status at the end of a department's board",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          // at least one non-whitespace character
          name: { type: "string", maxLength: 255, pattern: "\\S" },
          kind: { type: "string", enum: [ISSUE_STATUS_KIND.OPEN, ISSUE_STATUS_KIND.WAITING, ISSUE_STATUS_KIND.DONE] },
        },
        required: ["handler", "name", "kind"],
      },
      response: {
        200: issueStatusSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await createIssueStatus({
        departmentId: req.body.handler.targetDepartmentId,
        name: req.body.name,
        kind: req.body.kind,
      })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
