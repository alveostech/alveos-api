import { offTriage } from "./fields"
import { activeMinutes, slaOf, slaTargetsOf, SLA_TYPE_COLUMNS } from "./sla"
import { departmentHandlerSchema } from "$domains/issueStatuses/statuses"
import { todayKey } from "$domains/projects/projects"
import { issuesTable } from "$schemas/IssuesTable"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_SLA_TARGET, ISSUE_STATUS_KIND, ISSUE_TYPE_COLOR } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { issueVisibleTo } from "$utils/auth/issueVisibility"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const issuesService = service("issues")

const DAY_MS = 24 * 60 * 60 * 1000
const WEEK_MS = 7 * DAY_MS
// How many overdue and SLA-breached issues the Overview lists
const OVERDUE_LIMIT = 5

/** The middle value, or null for none. */
const median = (values: number[]) => {
  if (values.length === 0) {
    return null
  }
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] ?? null : Math.round(((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2)
}

type Person = { id: number, name: string }

/**
 * What a department's Overview counts, over the issues `userId` sees on its board (so not those
 * waiting for triage): open ones added in the last day, issues per type, open and overdue issues per
 * assignee, and the most overdue open issues. "Open" is not Done; overdue is past its due date.
 * And from the SLA clock: the first responses on time among the week's new issues with SLA (once
 * answered or late), the median time to fix of the week's closed issues against the week before,
 * and the issues breaching their SLA now. Shared by the route and the MCP tool.
 */
export const getDepartmentOverview = async({ departmentId, userId }: { departmentId: number, userId: number }) => {
  const today = todayKey()
  const now = new Date()
  const since = now.getTime() - DAY_MS
  const issues = await issuesService.list({
    where: { departmentId, RAW: table => offTriage(table as typeof issuesTable), AND: [issueVisibleTo(userId)] },
    columns: {
      id: true,
      title: true,
      due: true,
      priority: true,
      openedAt: true,
      closedAt: true,
      updateTimestamp: true,
      slaStoppedSince: true,
      slaStoppedMinutes: true,
      firstResponseMinutes: true,
    },
    with: {
      status: { columns: { kind: true } },
      type: { columns: { id: true, name: true, color: true, ...SLA_TYPE_COLUMNS } },
      assignee: { columns: { id: true, name: true } },
    },
  })

  const isOpen = (issue: (typeof issues)[number]) => issue.status.kind !== ISSUE_STATUS_KIND.DONE
  const isOverdue = (issue: (typeof issues)[number]) => isOpen(issue) && issue.due !== null && issue.due < today

  const types = new Map<number, { type: { id: number, name: string, color: ISSUE_TYPE_COLOR }, count: number }>()
  const load = new Map<number, { person: Person, open: number, overdue: number }>()
  for (const issue of issues) {
    const typeEntry = types.get(issue.type.id) ?? { type: issue.type, count: 0 }
    typeEntry.count += 1
    types.set(issue.type.id, typeEntry)
    if (issue.assignee && isOpen(issue)) {
      const loadEntry = load.get(issue.assignee.id) ?? { person: issue.assignee, open: 0, overdue: 0 }
      loadEntry.open += 1
      loadEntry.overdue += isOverdue(issue) ? 1 : 0
      load.set(issue.assignee.id, loadEntry)
    }
  }

  // first responses on time: the week's new issues with SLA, once answered or past their target
  const firstReplies = issues.flatMap(issue => {
    const targets = slaTargetsOf(issue)
    if (!targets || issue.openedAt.getTime() < now.getTime() - WEEK_MS) {
      return []
    }
    if (issue.firstResponseMinutes !== null) {
      return [issue.firstResponseMinutes <= targets.firstResponse]
    }
    return activeMinutes(issue, now) > targets.firstResponse ? [false] : []
  })
  const fixMinutes = (from: number, to: number) => issues.flatMap(issue =>
    (issue.status.kind === ISSUE_STATUS_KIND.DONE && issue.closedAt && issue.closedAt.getTime() >= from && issue.closedAt.getTime() < to
      ? [activeMinutes(issue, now)]
      : []))
  const medianFix = median(fixMinutes(now.getTime() - WEEK_MS, now.getTime() + 1))
  const medianFixBefore = median(fixMinutes(now.getTime() - 2 * WEEK_MS, now.getTime() - WEEK_MS))

  const withSla = issues.filter(issue => slaOf(issue, now) !== null)
  const breached = issues.flatMap(issue => {
    const sla = slaOf(issue, now)
    return sla && !sla.paused && new Date(sla.dueAt) < now ? [{ issue, sla }] : []
  }).sort((a, b) => a.sla.dueAt.localeCompare(b.sla.dueAt) || a.issue.id - b.issue.id)

  const overdue = issues
    .filter(isOverdue)
    .sort((a, b) => (a.due ?? "").localeCompare(b.due ?? "") || a.id - b.id)

  return {
    openSinceYesterday: issues.filter(issue => isOpen(issue) && issue.openedAt.getTime() >= since).length,
    types: [...types.values()].sort((a, b) => b.count - a.count || a.type.name.localeCompare(b.type.name)),
    teamLoad: [...load.values()].sort((a, b) => b.open - a.open || a.person.name.localeCompare(b.person.name)),
    overdue: overdue.slice(0, OVERDUE_LIMIT).map(({ id, title, due, assignee }) => ({ id, title, due: due ?? today, assignee })),
    moreOverdue: Math.max(0, overdue.length - OVERDUE_LIMIT),
    firstReplyOnTime: firstReplies.length > 0 ? Math.round(100 * firstReplies.filter(Boolean).length / firstReplies.length) : null,
    medianFixMinutes: medianFix,
    medianFixDelta: medianFix !== null && medianFixBefore !== null ? medianFix - medianFixBefore : null,
    // open issues with SLA not breaching it now (paused ones included), percent; null without any
    slaOnTime: withSla.length > 0 ? Math.round(100 * (withSla.length - breached.length) / withSla.length) : null,
    breachedCount: breached.length,
    breached: breached.slice(0, OVERDUE_LIMIT).map(({ issue, sla }) => ({
      id: issue.id,
      title: issue.title,
      target: sla.target,
      breachedAt: sla.dueAt,
      assignee: issue.assignee,
    })),
  }
}

const PERSON_SCHEMA = {
  type: "object",
  properties: { id: { type: "number" }, name: { type: "string" } },
  required: ["id", "name"],
} as const

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/department-overview",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issues"],
      operationId: "getDepartmentOverview",
      summary: "Get what a department's Overview tab counts",
      body: {
        type: "object",
        properties: { handler: departmentHandlerSchema },
        required: ["handler"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            openSinceYesterday: { type: "number" },
            types: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  type: {
                    type: "object",
                    properties: { id: { type: "number" }, name: { type: "string" }, color: { type: "string", enum: Object.values(ISSUE_TYPE_COLOR) } },
                    required: ["id", "name", "color"],
                  },
                  count: { type: "number" },
                },
                required: ["type", "count"],
              },
            },
            teamLoad: {
              type: "array",
              items: {
                type: "object",
                properties: { person: PERSON_SCHEMA, open: { type: "number" }, overdue: { type: "number" } },
                required: ["person", "open", "overdue"],
              },
            },
            overdue: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "number" },
                  title: { type: "string" },
                  due: { type: "string" },
                  assignee: { anyOf: [PERSON_SCHEMA, { type: "null" }] },
                },
                required: ["id", "title", "due", "assignee"],
              },
            },
            moreOverdue: { type: "number" },
            // percent; null when no new issue of the week has had its first-response target decided
            firstReplyOnTime: { type: ["number", "null"] },
            // minutes of the SLA clock; null without closed issues that week (or the one before, for the delta)
            medianFixMinutes: { type: ["number", "null"] },
            medianFixDelta: { type: ["number", "null"] },
            slaOnTime: { type: ["number", "null"] },
            breachedCount: { type: "number" },
            breached: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "number" },
                  title: { type: "string" },
                  target: { type: "string", enum: [ISSUE_SLA_TARGET.FIRST_RESPONSE, ISSUE_SLA_TARGET.RESOLUTION] },
                  breachedAt: { type: "string" },
                  assignee: { anyOf: [PERSON_SCHEMA, { type: "null" }] },
                },
                required: ["id", "title", "target", "breachedAt", "assignee"],
              },
            },
          },
          required: [
            "openSinceYesterday", "types", "teamLoad", "overdue", "moreOverdue",
            "firstReplyOnTime", "medianFixMinutes", "medianFixDelta", "slaOnTime", "breachedCount", "breached",
          ],
        },
      },
    },
    handler: async(req, reply) =>
      reply.send(await getDepartmentOverview({ departmentId: req.body.handler.targetDepartmentId, userId: req.user?.id ?? 0 })),
  })
}
