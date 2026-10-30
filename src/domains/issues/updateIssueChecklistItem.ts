import { issueChecklistItemSchema } from "./schema"
import {
  CHECKLIST_ITEM_BODY_PROPERTIES,
  CHECKLIST_ITEM_QUERY,
  CHECKLIST_TEXT_SCHEMA,
  checklistOwnerError,
  findChecklistItem,
  reminderFor,
} from "./checklist"
import { DUE_SCHEMA, findIssueInDepartment, isAssignable, recordEvents } from "./issues"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_EVENT_KIND, type IssueEventPayloads } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"

const issuesService = service("issues")
const issueChecklistItemsService = service("issueChecklistItems")

type UpdateIssueChecklistItemInput = {
  actorId: number
  departmentId: number
  issueId: number
  itemId: number
  text?: string
  assigneeId?: number | null
  due?: string | null
  reminder?: boolean
}

/**
 * Saves an item's details together, as one line of the activity log; fields left out stay as they
 * are, and a save that changes nothing logs nothing. Shared by the route and the MCP tool.
 */
export const updateIssueChecklistItem = async({
  actorId,
  departmentId,
  issueId,
  itemId,
  ...input
}: UpdateIssueChecklistItemInput) => {
  const issue = await findIssueInDepartment(departmentId, issueId)
  if (!issue) {
    return fail(404, `Issue ${issueId} not found`)
  }
  const item = await findChecklistItem(issueId, itemId)
  if (!item) {
    return fail(404, `Checklist item ${itemId} not found`)
  }

  const text = input.text?.trim() ?? item.text
  const assigneeId = input.assigneeId === undefined ? item.assignee?.id ?? null : input.assigneeId
  const due = input.due === undefined ? item.due : input.due
  const reminder = reminderFor(due, input.reminder ?? item.reminder)

  const changes: IssueEventPayloads[ISSUE_EVENT_KIND.CHECKLIST_ITEM_UPDATED]["changes"] = {}
  if (text !== item.text) {
    changes.text = text
  }
  if (assigneeId !== (item.assignee?.id ?? null)) {
    // an owner who has since left the department can stay, but can't be picked again
    if (assigneeId !== null && !(await isAssignable(departmentId, assigneeId, issue.projectId))) {
      return fail(400, checklistOwnerError)
    }
    changes.assigneeId = assigneeId
  }
  if (due !== item.due) {
    changes.due = due
  }
  if (reminder !== item.reminder) {
    changes.reminder = reminder
  }
  if (Object.keys(changes).length === 0) {
    return ok(item)
  }

  await transaction(async() => {
    await issueChecklistItemsService.update(itemId, { text, assigneeId, due, reminder })
    await recordEvents(issueId, actorId, [
      { kind: ISSUE_EVENT_KIND.CHECKLIST_ITEM_UPDATED, payload: { itemId, text: item.text, changes } },
    ])
    await issuesService.update(issueId, { updateTimestamp: new Date() })
  })

  return ok(await issueChecklistItemsService.getOrFail(itemId, CHECKLIST_ITEM_QUERY))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/checklist/update",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.PROJECT_ISSUE) },
    schema: {
      tags: ["issues"],
      operationId: "updateIssueChecklistItem",
      summary: "Save a checklist item's text, owner, due date and reminder",
      body: {
        type: "object",
        properties: {
          ...CHECKLIST_ITEM_BODY_PROPERTIES,
          text: CHECKLIST_TEXT_SCHEMA,
          assigneeId: { type: ["number", "null"] },
          due: DUE_SCHEMA,
          reminder: { type: "boolean" },
        },
        required: ["handler", "issueId", "itemId"],
      },
      response: {
        200: issueChecklistItemSchema,
        400: messageSchema,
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
      const result = await updateIssueChecklistItem({ actorId: req.user?.id ?? 0, departmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
