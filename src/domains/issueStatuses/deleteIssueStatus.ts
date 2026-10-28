import { REQUIRED_KINDS_MESSAGE, departmentHandlerSchema, hasRequiredKinds, listStatuses, messageSchema, savePositions } from "./statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"
import { transaction } from "$utils/drizzle/transaction"

const issueStatusesService = service("issueStatuses")

/** Deletes a status and closes the gap in board order; shared by the route and the MCP tool. */
export const deleteIssueStatus = async({ departmentId, statusId }: { departmentId: number, statusId: number }) => {
  return transaction(async() => {
    const statuses = await listStatuses(departmentId)
    if (!statuses.some(status => status.id === statusId)) {
      return fail(404, `Status ${statusId} not found`)
    }

    const rest = statuses.filter(status => status.id !== statusId)
    if (!hasRequiredKinds(rest)) {
      return fail(409, REQUIRED_KINDS_MESSAGE)
    }

    // TODO(phase 2): take a replacement status and move the status's issues to it first
    await issueStatusesService.delete(statusId)
    await savePositions(rest)

    return ok({ statusId })
  })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/delete",
    // department admins configure their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issueStatuses"],
      operationId: "deleteIssueStatus",
      summary: "Delete an issue status",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          statusId: { type: "number" },
        },
        required: ["handler", "statusId"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            statusId: { type: "number" },
          },
          required: ["statusId"],
          additionalProperties: false,
        },
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await deleteIssueStatus({ departmentId: req.body.handler.targetDepartmentId, statusId: req.body.statusId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
