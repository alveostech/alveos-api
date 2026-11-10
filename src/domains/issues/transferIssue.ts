import { eq } from "drizzle-orm"
import { issueListItemSchema } from "./schema"
import { takeIssueNumber } from "./createIssue"
import { checklistCounts, findIssueInDepartment, isAssignable, issueHandlerSchema, recordEvents, toListItem } from "./issues"
import { listSharedWith, shareCounts } from "./shares"
import { slaClockFor } from "./sla"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { issueFieldValuesTable } from "$schemas/IssueFieldValuesTable"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_EVENT_KIND, ISSUE_STATUS_KIND } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { db, transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"

const issuesService = service("issues")
const departmentsService = service("departments")
const issueStatusesService = service("issueStatuses")
const issueTypesService = service("issueTypes")
const issueChecklistItemsService = service("issueChecklistItems")
const issueSharesService = service("issueShares")

type TransferIssueInput = {
  actorId: number
  departmentId: number
  issueId: number
  toDepartmentId: number
  typeId: number
}

/**
 * Moves an issue to another department of its organization, which numbers it anew. What belongs to
 * the old department goes: its custom field values, and people who aren't in the new one stop being
 * assignee or checklist owners. The status becomes the new department's first of the same kind.
 * Shared by the route and the MCP tool.
 */
export const transferIssue = async({ actorId, departmentId, issueId, toDepartmentId, typeId }: TransferIssueInput) => {
  const issue = await findIssueInDepartment(departmentId, issueId)
  if (!issue) {
    return fail(404, `Issue ${issueId} not found`)
  }
  if (toDepartmentId === departmentId) {
    return fail(400, "The issue is already in this department")
  }

  const from = await departmentsService.getOrFail(departmentId)
  const [to] = await departmentsService.list({ where: { id: toDepartmentId, organizationId: from.organizationId }, limit: 1 })
  if (!to) {
    return fail(400, "An issue can only move within its organization")
  }
  if (to.archivedAt) {
    return fail(400, "That department is archived: it takes no issues")
  }
  const [type] = await issueTypesService.list({ where: { id: typeId, departmentId: toDepartmentId }, limit: 1 })
  if (!type || type.archived) {
    return fail(400, `Issue type ${typeId} can't be used in this department`)
  }

  const statuses = await issueStatusesService.list({ where: { departmentId: toDepartmentId } })
  const status = statuses.find(current => current.kind === issue.status.kind)
    ?? statuses.find(current => current.kind === ISSUE_STATUS_KIND.OPEN)
  if (!status) {
    return fail(400, "This department has no status for the issue")
  }

  const keepAssignee = issue.assigneeId !== null && (await isAssignable(toDepartmentId, issue.assigneeId, issue.projectId))
  const checklistOwners = await issueChecklistItemsService.list({ where: { issueId, assigneeId: { isNotNull: true } }, columns: { id: true, assigneeId: true } })
  const staleOwnerItems: number[] = []
  for (const item of checklistOwners) {
    if (item.assigneeId !== null && !(await isAssignable(toDepartmentId, item.assigneeId, issue.projectId))) {
      staleOwnerItems.push(item.id)
    }
  }
  // sharing is for people outside the department: whoever is in the new one no longer needs it
  const sharedWith = await listSharedWith(issueId)
  const nowMembers = (await Promise.all(sharedWith.map(async({ id }) => ((await isAssignable(toDepartmentId, id)) ? [id] : [])))).flat()

  await transaction(async() => {
    await issuesService.update(issueId, {
      departmentId: toDepartmentId,
      number: await takeIssueNumber(toDepartmentId),
      typeId,
      statusId: status.id,
      // the SLA clock goes on: only a status of another kind can stop or restart it
      ...slaClockFor(issue, issue.status.kind, status.kind),
      assigneeId: keepAssignee ? issue.assigneeId : null,
      requesterName: type.hasRequester ? issue.requesterName : null,
    })
    if (staleOwnerItems.length > 0) {
      await issueChecklistItemsService.update(staleOwnerItems, { assigneeId: null })
    }
    await db().delete(issueFieldValuesTable).where(eq(issueFieldValuesTable.issueId, issueId))
    if (nowMembers.length > 0) {
      const shares = await issueSharesService.list({ where: { issueId, userId: { in: nowMembers } }, columns: { id: true } })
      await issueSharesService.delete(shares.map(share => share.id))
    }
    await recordEvents(issueId, actorId, [{
      kind: ISSUE_EVENT_KIND.DEPARTMENT_CHANGED,
      payload: { fromDepartmentId: departmentId, toDepartmentId, fromKey: `${issue.department.issuePrefix}-${issue.number}` },
    }])
  })

  const moved = await findIssueInDepartment(toDepartmentId, issueId)
  if (!moved) {
    return fail(404, `Issue ${issueId} not found`)
  }
  const [counts, shares] = await Promise.all([checklistCounts([issueId]), shareCounts([issueId])])
  return ok(toListItem(moved, counts.get(issueId), shares.get(issueId)))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/transfer",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issues"],
      operationId: "transferIssue",
      summary: "Move an issue to another department of its organization",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
          toDepartmentId: { type: "number" },
          typeId: { type: "number" },
        },
        required: ["handler", "issueId", "toDepartmentId", "typeId"],
      },
      response: {
        200: issueListItemSchema,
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
      const result = await transferIssue({ actorId: req.user?.id ?? 0, departmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
