import { issueViewSchema } from "./schema"
import { FILTERS_MESSAGE, fitsDepartment, toIssueView, VIEW_BODY_PROPERTIES } from "./views"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import type { ISSUE_VIEW_LAYOUT } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import type { StructuredFilter } from "$utils/drizzle/filters"
import service from "$utils/service"

const issueViewsService = service("issueViews")

export type IssueViewInput = {
  name: string
  layout: ISSUE_VIEW_LAYOUT
  filters: StructuredFilter[]
  hiddenStatusIds: number[]
  shared: boolean
}

/** Saves a view of the department's issues for `userId`; shared by the route and the MCP tool. */
export const createIssueView = async({ departmentId, userId, ...view }: IssueViewInput & { departmentId: number, userId: number }) => {
  if (!await fitsDepartment(departmentId, view.filters)) {
    return fail(400, FILTERS_MESSAGE)
  }
  const created = await issueViewsService.insert({ ...view, name: view.name.trim(), departmentId, ownerId: userId })
  return ok(await toIssueView(created, userId))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/create",
    // any member saves views; sharing one with the department needs nothing more
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issueViews"],
      operationId: "createIssueView",
      summary: "Save a view of a department's issues",
      body: {
        type: "object",
        properties: { handler: departmentHandlerSchema, ...VIEW_BODY_PROPERTIES },
        required: ["handler", "name", "layout", "filters", "hiddenStatusIds", "shared"],
      },
      response: {
        200: issueViewSchema,
        400: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...view } = req.body
      const result = await createIssueView({ ...view, departmentId: handler.targetDepartmentId, userId: req.user?.id ?? 0 })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
