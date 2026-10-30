import { issueChecklistItemSchema } from "./schema"
import { CHECKLIST_ITEM_BODY_PROPERTIES, CHECKLIST_ITEM_QUERY, findChecklistItem } from "./checklist"
import { findIssueInDepartment } from "./issues"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"

const issuesService = service("issues")
const issueChecklistItemsService = service("issueChecklistItems")

type SetIssueChecklistItemDoneInput = {
  departmentId: number
  issueId: number
  itemId: number
  done: boolean
}

/** Ticks an item off or back on, which the activity log leaves out; shared by the route and the MCP tool. */
export const setIssueChecklistItemDone = async({ departmentId, issueId, itemId, done }: SetIssueChecklistItemDoneInput) => {
  if (!(await findIssueInDepartment(departmentId, issueId))) {
    return fail(404, `Issue ${issueId} not found`)
  }
  const item = await findChecklistItem(issueId, itemId)
  if (!item) {
    return fail(404, `Checklist item ${itemId} not found`)
  }
  if (done === (item.doneAt !== null)) {
    return ok(item)
  }

  await transaction(async() => {
    await issueChecklistItemsService.update(itemId, { doneAt: done ? new Date() : null })
    await issuesService.update(issueId, { updateTimestamp: new Date() })
  })

  return ok(await issueChecklistItemsService.getOrFail(itemId, CHECKLIST_ITEM_QUERY))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/checklist/set-done",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.PROJECT_ISSUE) },
    schema: {
      tags: ["issues"],
      operationId: "setIssueChecklistItemDone",
      summary: "Tick a checklist item off, or back on",
      body: {
        type: "object",
        properties: {
          ...CHECKLIST_ITEM_BODY_PROPERTIES,
          done: { type: "boolean" },
        },
        required: ["handler", "issueId", "itemId", "done"],
      },
      response: {
        200: issueChecklistItemSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(handler)
      if (!departmentId) {
        return reply.status(404).send({ message: `Issue ${input.issueId} not found` })
      }
      const result = await setIssueChecklistItemDone({ departmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
