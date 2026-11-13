import { issueListItemSchema } from "./schema"
import {
  DUE_SCHEMA,
  LABEL_SCHEMA,
  PRIORITY_SCHEMA,
  checklistCounts,
  canUseProject,
  closedAtFor,
  findIssueInDepartment,
  isAssignable,
  issueAssigneeError,
  issueHandlerSchema,
  issueProjectError,
  recordEvents,
  toListItem,
} from "./issues"
import { REOPEN_REASON_SCHEMA, canReopenIssue, isReopening, reopenForbiddenError, reopenReasonError } from "./reopen"
import { slaClockFor } from "./sla"
import { currentIssueOrigin } from "./originContext"
import { currentIssueSourceId } from "./sourceContext"
import { shareCounts } from "./shares"
import { messageSchema } from "$domains/issueStatuses/statuses"
import type { IssueSchema, NewIssueEventSchema } from "$schemas"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_EVENT_KIND, ISSUE_PRIORITY } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"

const issuesService = service("issues")
const issueStatusesService = service("issueStatuses")
const issueMessagesService = service("issueMessages")

type UpdateIssueInput = {
  /** Who makes the change. */
  actorId: number
  departmentId: number
  issueId: number
  statusId?: number
  priority?: ISSUE_PRIORITY
  /** `null` unassigns. */
  assigneeId?: number | null
  /** YYYY-MM-DD, `null` clears it. */
  due?: string | null
  labels?: string[]
  /** `null` takes it out of its project. */
  projectId?: number | null
  /** Required to reopen a closed issue (out of a Done status): kept on it as an internal note. */
  reopenReason?: string
}

const sameLabels = (a: string[], b: string[]) => a.length === b.length && a.every(label => b.includes(label))

/**
 * Changes an issue's properties (only the ones given), logging each change; shared by the route and the MCP tool.
 * Reopening a closed issue (out of Done) takes a `reopenReason`, saved as an internal note, and is only for its
 * assignee, its creator and the department's admins (403 for anyone else).
 */
export const updateIssue = async({ actorId, departmentId, issueId, statusId, priority, assigneeId, due, labels: rawLabels, projectId, reopenReason }: UpdateIssueInput) => {
  const issue = await findIssueInDepartment(departmentId, issueId)
  if (!issue) {
    return fail(404, `Issue ${issueId} not found`)
  }

  const changes: Partial<IssueSchema> = {}
  const events: Pick<NewIssueEventSchema, "kind" | "payload">[] = []
  let reopenNote: string | null = null

  if (statusId !== undefined && statusId !== issue.statusId) {
    const [status] = await issueStatusesService.list({ where: { id: statusId, departmentId }, limit: 1 })
    if (!status) {
      return fail(400, `Status ${statusId} can't be used in this department`)
    }
    if (isReopening(issue.status.kind, status.kind)) {
      if (!await canReopenIssue(actorId, issue, departmentId)) {
        return fail(403, reopenForbiddenError)
      }
      reopenNote = reopenReason?.trim() || null
      if (!reopenNote) {
        return fail(400, reopenReasonError)
      }
    }
    changes.statusId = status.id
    changes.closedAt = closedAtFor(status.kind, issue.closedAt)
    Object.assign(changes, slaClockFor(issue, issue.status.kind, status.kind))
    events.push({ kind: ISSUE_EVENT_KIND.STATUS_CHANGED, payload: { fromStatusId: issue.statusId, toStatusId: status.id } })
  }
  if (priority !== undefined && priority !== issue.priority) {
    changes.priority = priority
    events.push({ kind: ISSUE_EVENT_KIND.PRIORITY_CHANGED, payload: { from: issue.priority, to: priority } })
  }
  if (projectId !== undefined && projectId !== issue.projectId) {
    if (projectId !== null && !(await canUseProject(actorId, departmentId, projectId))) {
      return fail(400, issueProjectError)
    }
    changes.projectId = projectId
    events.push({ kind: ISSUE_EVENT_KIND.PROJECT_CHANGED, payload: { fromProjectId: issue.projectId, toProjectId: projectId } })
  }
  if (assigneeId !== undefined && assigneeId !== issue.assigneeId) {
    if (assigneeId !== null && !(await isAssignable(departmentId, assigneeId, projectId === undefined ? issue.projectId : projectId))) {
      return fail(400, issueAssigneeError)
    }
    changes.assigneeId = assigneeId
    events.push({ kind: ISSUE_EVENT_KIND.ASSIGNEE_CHANGED, payload: { fromUserId: issue.assigneeId, toUserId: assigneeId } })
  }
  if (due !== undefined && due !== issue.due) {
    changes.due = due
    events.push({ kind: ISSUE_EVENT_KIND.DUE_CHANGED, payload: { from: issue.due, to: due } })
  }
  const labels = rawLabels && [...new Set(rawLabels.map(label => label.trim()).filter(Boolean))]
  if (labels && !sameLabels(labels, issue.labels)) {
    changes.labels = labels
    events.push({ kind: ISSUE_EVENT_KIND.LABELS_CHANGED, payload: { from: issue.labels, to: labels } })
  }

  if (events.length > 0) {
    await transaction(async() => {
      await issuesService.update(issueId, changes)
      await recordEvents(issueId, actorId, events)
      if (reopenNote) {
        // why it was reopened, next to the status change in its conversation
        await issueMessagesService.insert({ issueId, authorId: actorId, body: reopenNote, internal: true, sourceId: currentIssueSourceId(), origin: currentIssueOrigin() })
      }
    })
  }

  const updated = await findIssueInDepartment(departmentId, issueId)
  if (!updated) {
    return fail(404, `Issue ${issueId} not found`)
  }
  const [counts, shares] = await Promise.all([checklistCounts([issueId]), shareCounts([issueId])])
  return ok(toListItem(updated, counts.get(issueId), shares.get(issueId)))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/update",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.PROJECT_ISSUE) },
    schema: {
      tags: ["issues"],
      operationId: "updateIssue",
      summary: "Change an issue's status, priority, assignee, due date, labels or project",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
          statusId: { type: "number" },
          priority: PRIORITY_SCHEMA,
          assigneeId: { type: ["number", "null"] },
          due: DUE_SCHEMA,
          labels: { type: "array", maxItems: 20, items: LABEL_SCHEMA },
          projectId: { type: ["number", "null"] },
          // required to move a closed issue out of Done: why, kept as an internal note
          reopenReason: REOPEN_REASON_SCHEMA,
        },
        required: ["handler", "issueId"],
      },
      response: {
        200: issueListItemSchema,
        400: messageSchema,
        // reopening a closed issue: only its assignee, its creator or the department's admins
        403: messageSchema,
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
      const result = await updateIssue({ actorId: req.user?.id ?? 0, departmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
