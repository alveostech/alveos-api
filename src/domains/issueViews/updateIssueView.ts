import { issueViewSchema } from "./schema"
import { canManage, findVisible, FILTERS_MESSAGE, fitsDepartment, toIssueView, VIEW_BODY_PROPERTIES } from "./views"
import type { IssueViewInput } from "./createIssueView"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const issueViewsService = service("issueViews")

/** Changes a view `userId` manages; only what's given changes. Shared by the route and the MCP tool. */
export const updateIssueView = async({ departmentId, userId, viewId, ...changes }: Partial<IssueViewInput> & { departmentId: number, userId: number, viewId: number }) => {
  const view = await findVisible(departmentId, viewId, userId)
  if (!view) {
    return fail(404, `View ${viewId} not found`)
  }
  if (!await canManage(view, userId)) {
    return fail(403, "Only its owner, or the department's admins for a shared view, can change it")
  }
  if (changes.filters && !await fitsDepartment(departmentId, changes.filters)) {
    return fail(400, FILTERS_MESSAGE)
  }
  await issueViewsService.update(viewId, { ...changes, ...(changes.name !== undefined && { name: changes.name.trim() }) })
  return ok(await toIssueView(await issueViewsService.getOrFail(viewId), userId))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/update",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issueViews"],
      operationId: "updateIssueView",
      summary: "Change a saved view",
      body: {
        type: "object",
        properties: { handler: departmentHandlerSchema, viewId: { type: "number" }, ...VIEW_BODY_PROPERTIES },
        required: ["handler", "viewId"],
      },
      response: {
        200: issueViewSchema,
        400: messageSchema,
        403: messageSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...changes } = req.body
      const result = await updateIssueView({ ...changes, departmentId: handler.targetDepartmentId, userId: req.user?.id ?? 0 })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
