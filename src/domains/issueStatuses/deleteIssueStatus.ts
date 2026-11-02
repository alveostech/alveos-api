import { and, eq, sql } from "drizzle-orm"
import { REQUIRED_KINDS_MESSAGE, departmentHandlerSchema, hasRequiredKinds, listStatuses, messageSchema, savePositions } from "./statuses"
import { issuesTable } from "$schemas/IssuesTable"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import { ISSUE_EVENT_KIND, ISSUE_STATUS_KIND } from "$types/issues"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"
import { db, transaction } from "$utils/drizzle/transaction"

const issueStatusesService = service("issueStatuses")
const issueEventsService = service("issueEvents")

type DeleteIssueStatusInput = {
  /** Who deletes it: the moves are logged in their name. */
  actorId: number
  departmentId: number
  statusId: number
  /** Where the status's issues move; required only while it has some. */
  replacementStatusId?: number
}

/**
 * Deletes a status, moving its issues to `replacementStatusId` first (each move logged), and closes the
 * gap in board order; shared by the route and the MCP tool.
 */
/**
 * The SLA clock's columns for issues moving in bulk between statuses of these kinds, like
 * `slaClockFor` (domains/issues/sla.ts) in SQL: it runs only in Open statuses.
 */
const slaClockMove = (fromKind: ISSUE_STATUS_KIND, toKind: ISSUE_STATUS_KIND) => {
  const fromOpen = fromKind === ISSUE_STATUS_KIND.OPEN
  const toOpen = toKind === ISSUE_STATUS_KIND.OPEN
  if (fromOpen === toOpen) {
    return {}
  }
  if (fromOpen) {
    return { slaStoppedSince: sql`now()` }
  }
  // stopped before the clock was recorded: since its closing, or last change
  const since = sql`coalesce(${issuesTable.slaStoppedSince}, ${issuesTable.closedAt}, ${issuesTable.updateTimestamp})`
  return {
    slaStoppedSince: null,
    slaStoppedMinutes: sql`${issuesTable.slaStoppedMinutes} + greatest(0, floor(extract(epoch from now() - ${since}) / 60))::int`,
  }
}

export const deleteIssueStatus = async({ actorId, departmentId, statusId, replacementStatusId }: DeleteIssueStatusInput) => {
  return transaction(async() => {
    const statuses = await listStatuses(departmentId)
    if (!statuses.some(status => status.id === statusId)) {
      return fail(404, `Status ${statusId} not found`)
    }

    const rest = statuses.filter(status => status.id !== statusId)
    if (!hasRequiredKinds(rest)) {
      return fail(409, REQUIRED_KINDS_MESSAGE)
    }

    const moved = await db()
      .select({ id: issuesTable.id })
      .from(issuesTable)
      .where(and(eq(issuesTable.departmentId, departmentId), eq(issuesTable.statusId, statusId)))
    if (moved.length > 0) {
      const replacement = rest.find(status => status.id === replacementStatusId)
      if (!replacement) {
        return fail(400, "Pick the status the issues of the deleted one move to")
      }
      await db()
        .update(issuesTable)
        .set({
          statusId: replacement.id,
          // closing keeps the date of issues that were already closed
          closedAt: replacement.kind === ISSUE_STATUS_KIND.DONE ? sql`coalesce(${issuesTable.closedAt}, now())` : null,
          ...slaClockMove(statuses.find(status => status.id === statusId)?.kind ?? replacement.kind, replacement.kind),
          updateTimestamp: new Date(),
        })
        .where(and(eq(issuesTable.departmentId, departmentId), eq(issuesTable.statusId, statusId)))
      await issueEventsService.insert(moved.map(({ id }) => ({
        issueId: id,
        actorId,
        kind: ISSUE_EVENT_KIND.STATUS_CHANGED,
        payload: { fromStatusId: statusId, toStatusId: replacement.id },
      })))
    }

    await issueStatusesService.delete(statusId)
    await savePositions(rest)

    return ok({ statusId, movedIssues: moved.length })
  })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/delete",
    // department admins configure their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issueStatuses"],
      operationId: "deleteIssueStatus",
      summary: "Delete an issue status, moving its issues to another one",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          statusId: { type: "number" },
          replacementStatusId: { type: "number" },
        },
        required: ["handler", "statusId"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            statusId: { type: "number" },
            movedIssues: { type: "number" },
          },
          required: ["statusId", "movedIssues"],
          additionalProperties: false,
        },
        400: messageSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await deleteIssueStatus({
        actorId: req.user?.id ?? 0,
        departmentId: req.body.handler.targetDepartmentId,
        statusId: req.body.statusId,
        replacementStatusId: req.body.replacementStatusId,
      })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
