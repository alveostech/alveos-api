import { issueStatusSchema } from "./schema"
import { REQUIRED_KINDS_MESSAGE, departmentHandlerSchema, hasRequiredKinds, listStatuses, messageSchema } from "./statuses"
import { countIssuesBy } from "$domains/issues/issues"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import { ISSUE_STATUS_KIND } from "$types/issues"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"

const issueStatusesService = service("issueStatuses")

/** Renames a status and/or changes its kind (only the ones given); shared by the route and the MCP tool. */
export const updateIssueStatus = async({ departmentId, statusId, name: rawName, kind }: {
  departmentId: number
  statusId: number
  name?: string
  kind?: ISSUE_STATUS_KIND
}) => {
  const name = rawName?.trim()

  const statuses = await listStatuses(departmentId)
  const status = statuses.find(current => current.id === statusId)
  if (!status) {
    return fail(404, `Status ${statusId} not found`)
  }

  if (name !== undefined && statuses.some(current => current.id !== statusId && current.name === name)) {
    return fail(409, "A status with this name already exists")
  }
  if (kind !== undefined && kind !== status.kind) {
    if (!hasRequiredKinds(statuses.map(current => (current.id === statusId ? { kind } : current)))) {
      return fail(409, REQUIRED_KINDS_MESSAGE)
    }
    // the kind tells the platform what the status means: its issues would silently close or reopen
    if (((await countIssuesBy("statusId", departmentId)).get(statusId) ?? 0) > 0) {
      return fail(409, "A status's kind can change only while no issue uses it")
    }
  }

  const changes = { ...(name !== undefined && { name }), ...(kind !== undefined && { kind }) }
  await issueStatusesService.update(statusId, changes)

  return ok({ ...status, ...changes })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/update",
    // department admins configure their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issueStatuses"],
      operationId: "updateIssueStatus",
      summary: "Rename an issue status or change its kind",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          statusId: { type: "number" },
          // at least one non-whitespace character
          name: { type: "string", maxLength: 255, pattern: "\\S" },
          kind: { type: "string", enum: [ISSUE_STATUS_KIND.OPEN, ISSUE_STATUS_KIND.WAITING, ISSUE_STATUS_KIND.DONE] },
        },
        required: ["handler", "statusId"],
      },
      response: {
        200: issueStatusSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...changes } = req.body
      const result = await updateIssueStatus({ departmentId: handler.targetDepartmentId, ...changes })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
