import { count, eq, inArray } from "drizzle-orm"
import type { NewIssueEventSchema } from "$schemas"
import { issueChecklistItemsTable } from "$schemas/IssueChecklistItemsTable"
import { issuesTable } from "$schemas/IssuesTable"
import { ISSUE_PRIORITY, ISSUE_STATUS_KIND } from "$types/issues"
import { PROJECT_STATUS } from "$types/projects"
import { getProjectRoles } from "$utils/auth/securityHook"
import { db } from "$utils/drizzle/transaction"
import { currentIssueOrigin } from "./originContext"
import { currentIssueSourceId } from "./sourceContext"
import { SLA_TYPE_COLUMNS, slaOf } from "./sla"
import service from "$utils/service"

const issuesService = service("issues")
const issueEventsService = service("issueEvents")
const departmentUsersService = service("departmentUsers")
const projectMembersService = service("projectMembers")
const projectsService = service("projects")
const departmentsService = service("departments")

const PERSON_COLUMNS = { id: true, name: true, avatarColor: true } as const

/**
 * The `handler` of routes acting on one issue: its department, or the issue itself when the caller
 * only knows its id (e.g. from a link). Exactly one of the two.
 */
export const issueHandlerSchema = {
  type: "object",
  properties: {
    targetDepartmentId: { type: "number" },
    targetIssueId: { type: "number" },
  },
  minProperties: 1,
  maxProperties: 1,
  additionalProperties: false,
} as const

/** What a listed issue points to, resolved in the same query. */
export const ISSUE_WITH = {
  department: { columns: { id: true, name: true, issuePrefix: true } },
  // with what the SLA needs from it (`toListItem` leaves that out)
  type: { columns: { id: true, name: true, color: true, hasRequester: true, ...SLA_TYPE_COLUMNS } },
  status: { columns: { id: true, name: true, kind: true } },
  assignee: { columns: PERSON_COLUMNS },
  project: { columns: { id: true, name: true } },
} as const

type IssueRow = Awaited<ReturnType<typeof issuesService.list<{ with: typeof ISSUE_WITH }>>>[number]

/**
 * A row with its relations as `issueListItemSchema` shows it: the key built, the SLA worked out, the
 * description and the SLA clock's own columns left out.
 */
export const toListItem = (row: IssueRow, checklist = { done: 0, total: 0 }, sharedWith = 0) => {
  const {
    department: { issuePrefix, ...department },
    type: { id, name, color },
    description: _description,
    slaStoppedSince: _stoppedSince,
    slaStoppedMinutes: _stoppedMinutes,
    firstResponseMinutes: _firstResponse,
    firstResponseBreachNotifiedAt: _firstResponseNotified,
    resolutionBreachNotifiedAt: _resolutionNotified,
    ...issue
  } = row
  return {
    ...issue,
    key: `${issuePrefix}-${issue.number}`,
    department,
    type: { id, name, color },
    sla: slaOf(row),
    checklist,
    sharedWith,
  }
}

/** How many checklist items each of the issues has, and how many are ticked off, by issue id. */
export const checklistCounts = async(issueIds: number[]) => {
  if (issueIds.length === 0) {
    return new Map<number, { done: number, total: number }>()
  }
  const rows = await db()
    .select({
      issueId: issueChecklistItemsTable.issueId,
      done: count(issueChecklistItemsTable.doneAt),
      total: count(),
    })
    .from(issueChecklistItemsTable)
    .where(inArray(issueChecklistItemsTable.issueId, issueIds))
    .groupBy(issueChecklistItemsTable.issueId)
  return new Map(rows.map(({ issueId, ...counts }) => [issueId, counts]))
}

/** The issue, only if it belongs to `departmentId`: an issue of another department is treated as not found. */
export const findIssueInDepartment = async(departmentId: number, issueId: number) => {
  const [issue] = await issuesService.list({ where: { id: issueId, departmentId }, limit: 1, with: ISSUE_WITH })
  return issue ?? null
}

/**
 * Whether `userId` can be assigned an issue of the department: an unblocked member of it, or of
 * the issue's project.
 */
export const isAssignable = async(departmentId: number, userId: number, projectId: number | null = null) => {
  const [membership] = await departmentUsersService.list({
    where: { departmentId, organizationUser: { userId, blocked: false } },
    limit: 1,
  })
  if (membership) {
    return true
  }
  if (projectId === null) {
    return false
  }
  const [member] = await projectMembersService.list({ where: { projectId, organizationUser: { userId, blocked: false } }, limit: 1 })
  return member !== undefined
}

/** `closedAt` for an issue entering a status of `kind`: set on reaching Done, cleared when leaving it. */
export const closedAtFor = (kind: ISSUE_STATUS_KIND, current: Date | null) =>
  kind === ISSUE_STATUS_KIND.DONE ? current ?? new Date() : null

/** Writes activity-log lines; call it inside the transaction that makes the change. */
export const recordEvents = async(issueId: number, actorId: number | null, events: Pick<NewIssueEventSchema, "kind" | "payload">[]) => {
  if (events.length > 0) {
    const sourceId = currentIssueSourceId()
    const origin = currentIssueOrigin()
    await issueEventsService.insert(events.map(event => ({ ...event, issueId, actorId, sourceId, origin })))
  }
}

/** Whether `userId` can put an issue of the department in a project: one of its people, in the same organization, not archived. */
export const canUseProject = async(userId: number, departmentId: number, projectId: number) => {
  const project = await projectsService.get(projectId)
  const department = await departmentsService.get(departmentId)
  if (!project || project.organizationId !== department?.organizationId || project.status === PROJECT_STATUS.ARCHIVED) {
    return false
  }
  return (await getProjectRoles(userId, projectId)).length > 0
}

export const issueProjectError = "This project can't take the issue"

export const issueAssigneeError = "The assignee must be a member of the issue's department or project"

// body schemas shared by the routes that set these fields
export const LABEL_SCHEMA = { type: "string", minLength: 1, maxLength: 50 } as const
export const DUE_SCHEMA = { type: ["string", "null"], pattern: "^\\d{4}-\\d{2}-\\d{2}$" } as const
export const PRIORITY_SCHEMA = {
  type: "string",
  enum: [ISSUE_PRIORITY.URGENT, ISSUE_PRIORITY.HIGH, ISSUE_PRIORITY.MEDIUM, ISSUE_PRIORITY.LOW],
} as const

/** How many of the department's issues use each status (`statusId`) or type (`typeId`), by id. */
export const countIssuesBy = async(column: "statusId" | "typeId", departmentId: number) => {
  const rows = await db()
    .select({ id: issuesTable[column], count: count() })
    .from(issuesTable)
    .where(eq(issuesTable.departmentId, departmentId))
    .groupBy(issuesTable[column])
  return new Map(rows.map(row => [row.id, row.count]))
}
