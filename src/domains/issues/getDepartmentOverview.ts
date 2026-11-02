import { offTriage } from "./fields"
import { departmentHandlerSchema } from "$domains/issueStatuses/statuses"
import { todayKey } from "$domains/projects/projects"
import { issuesTable } from "$schemas/IssuesTable"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_STATUS_KIND, ISSUE_TYPE_COLOR } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { issueVisibleTo } from "$utils/auth/issueVisibility"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const issuesService = service("issues")

const DAY_MS = 24 * 60 * 60 * 1000
// How many overdue issues the Overview lists
const OVERDUE_LIMIT = 5

type Person = { id: number, name: string }

/**
 * What a department's Overview counts, over the issues `userId` sees on its board (so not those
 * waiting for triage): open ones added in the last day, issues per type, open and overdue issues per
 * assignee, and the most overdue open issues. "Open" is not Done; overdue is past its due date.
 * Shared by the route and the MCP tool.
 */
export const getDepartmentOverview = async({ departmentId, userId }: { departmentId: number, userId: number }) => {
  const today = todayKey()
  const since = Date.now() - DAY_MS
  const issues = await issuesService.list({
    where: { departmentId, RAW: table => offTriage(table as typeof issuesTable), AND: [issueVisibleTo(userId)] },
    columns: { id: true, title: true, due: true, openedAt: true },
    with: {
      status: { columns: { kind: true } },
      type: { columns: { id: true, name: true, color: true } },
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

  const overdue = issues
    .filter(isOverdue)
    .sort((a, b) => (a.due ?? "").localeCompare(b.due ?? "") || a.id - b.id)

  return {
    openSinceYesterday: issues.filter(issue => isOpen(issue) && issue.openedAt.getTime() >= since).length,
    types: [...types.values()].sort((a, b) => b.count - a.count || a.type.name.localeCompare(b.type.name)),
    teamLoad: [...load.values()].sort((a, b) => b.open - a.open || a.person.name.localeCompare(b.person.name)),
    overdue: overdue.slice(0, OVERDUE_LIMIT).map(({ id, title, due, assignee }) => ({ id, title, due: due ?? today, assignee })),
    moreOverdue: Math.max(0, overdue.length - OVERDUE_LIMIT),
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
          },
          required: ["openSinceYesterday", "types", "teamLoad", "overdue", "moreOverdue"],
        },
      },
    },
    handler: async(req, reply) =>
      reply.send(await getDepartmentOverview({ departmentId: req.body.handler.targetDepartmentId, userId: req.user?.id ?? 0 })),
  })
}
