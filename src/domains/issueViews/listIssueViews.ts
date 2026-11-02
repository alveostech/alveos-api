import { issueViewSchema } from "./schema"
import { toIssueView, visibleTo } from "./views"
import { departmentHandlerSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const issueViewsService = service("issueViews")

/** The department's views `userId` sees: their own and the shared ones, by name; shared by the route and the MCP tool. */
export const listIssueViews = async({ departmentId, userId }: { departmentId: number, userId: number }) => {
  const views = await issueViewsService.list({ where: { departmentId, ...visibleTo(userId) } })
  return Promise.all(views.map(view => toIssueView(view, userId)))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issueViews"],
      operationId: "listIssueViews",
      summary: "List a department's saved views I can see",
      body: {
        type: "object",
        properties: { handler: departmentHandlerSchema },
        required: ["handler"],
      },
      response: { 200: { type: "array", items: issueViewSchema } },
    },
    handler: async(req, reply) =>
      reply.send(await listIssueViews({ departmentId: req.body.handler.targetDepartmentId, userId: req.user?.id ?? 0 })),
  })
}
