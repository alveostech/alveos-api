import { issueChecklistItemSchema } from "./schema"
import { CHECKLIST_ITEM_QUERY, CHECKLIST_TEXT_SCHEMA, checklistOwnerError, reminderFor } from "./checklist"
import { DUE_SCHEMA, findIssueInDepartment, isAssignable, issueHandlerSchema, recordEvents } from "./issues"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_EVENT_KIND } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"

const issuesService = service("issues")
const issueChecklistItemsService = service("issueChecklistItems")

type CreateIssueChecklistItemInput = {
  actorId: number
  departmentId: number
  issueId: number
  text: string
  assigneeId?: number | null
  due?: string | null
  reminder?: boolean
}

/** Adds an item to an issue's checklist and logs it; shared by the route and the MCP tool. */
export const createIssueChecklistItem = async({
  actorId,
  departmentId,
  issueId,
  text,
  assigneeId = null,
  due = null,
  reminder = false,
}: CreateIssueChecklistItemInput) => {
  const issue = await findIssueInDepartment(departmentId, issueId)
  if (!issue) {
    return fail(404, `Issue ${issueId} not found`)
  }
  if (assigneeId !== null && !(await isAssignable(departmentId, assigneeId, issue.projectId))) {
    return fail(400, checklistOwnerError)
  }

  const trimmed = text.trim()
  const itemId = await transaction(async() => {
    const item = await issueChecklistItemsService.insert({
      issueId,
      text: trimmed,
      creatorId: actorId,
      assigneeId,
      due,
      reminder: reminderFor(due, reminder),
    })
    await recordEvents(issueId, actorId, [
      { kind: ISSUE_EVENT_KIND.CHECKLIST_ITEM_ADDED, payload: { itemId: item.id, text: trimmed } },
    ])
    // a checklist change counts as activity: the issue rises in lists sorted by last update
    await issuesService.update(issueId, { updateTimestamp: new Date() })
    return item.id
  })

  return ok(await issueChecklistItemsService.getOrFail(itemId, CHECKLIST_ITEM_QUERY))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/checklist/create",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.PROJECT_ISSUE) },
    schema: {
      tags: ["issues"],
      operationId: "createIssueChecklistItem",
      summary: "Add an item to an issue's checklist",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
          text: CHECKLIST_TEXT_SCHEMA,
          assigneeId: { type: ["number", "null"] },
          due: DUE_SCHEMA,
          reminder: { type: "boolean" },
        },
        required: ["handler", "issueId", "text"],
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
      const result = await createIssueChecklistItem({ actorId: req.user?.id ?? 0, departmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
