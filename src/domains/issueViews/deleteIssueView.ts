import { canManage, findVisible } from "./views"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const issueViewsService = service("issueViews")

/** Deletes a view `userId` manages; shared by the route and the MCP tool. */
export const deleteIssueView = async({ departmentId, userId, viewId }: { departmentId: number, userId: number, viewId: number }) => {
  const view = await findVisible(departmentId, viewId, userId)
  if (!view) {
    return fail(404, `View ${viewId} not found`)
  }
  if (!await canManage(view, userId)) {
    return fail(403, "Only its owner, or the department's admins for a shared view, can delete it")
  }
  await issueViewsService.delete(viewId)
  return ok({ message: "Deleted" })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/delete",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issueViews"],
      operationId: "deleteIssueView",
      summary: "Delete a saved view",
      body: {
        type: "object",
        properties: { handler: departmentHandlerSchema, viewId: { type: "number" } },
        required: ["handler", "viewId"],
      },
      response: {
        200: messageSchema,
        403: messageSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await deleteIssueView({ departmentId: req.body.handler.targetDepartmentId, userId: req.user?.id ?? 0, viewId: req.body.viewId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
