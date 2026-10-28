import { issueStatusSchema } from "./schema"
import { departmentHandlerSchema, listStatuses, messageSchema, savePositions } from "./statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { transaction } from "$utils/drizzle/transaction"

/** Moves a status to `position` (0-based) in board order; shared by the route and the MCP tool. */
export const moveIssueStatus = async({ departmentId, statusId, position }: { departmentId: number, statusId: number, position: number }) => {
  return transaction(async() => {
    const statuses = await listStatuses(departmentId)
    const moving = statuses.find(status => status.id === statusId)
    if (!moving) {
      return fail(404, `Status ${statusId} not found`)
    }

    const rest = statuses.filter(status => status.id !== statusId)
    const index = Math.min(position, rest.length)

    return ok(await savePositions([...rest.slice(0, index), moving, ...rest.slice(index)]))
  })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/move",
    // department admins configure their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issueStatuses"],
      operationId: "moveIssueStatus",
      summary: "Move an issue status to a new place on the department's board",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          statusId: { type: "number" },
          // past the end means last
          position: { type: "integer", minimum: 0 },
        },
        required: ["handler", "statusId", "position"],
      },
      response: {
        // the department's statuses in their new order
        200: { type: "array", items: issueStatusSchema },
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await moveIssueStatus({
        departmentId: req.body.handler.targetDepartmentId,
        statusId: req.body.statusId,
        position: req.body.position,
      })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
