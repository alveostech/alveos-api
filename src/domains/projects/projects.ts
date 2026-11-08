import type { AVATAR_COLOR } from "$types/users"
import { count, eq, inArray, sql } from "drizzle-orm"
import { departmentsTable } from "$schemas/DepartmentsTable"
import { issueStatusesTable } from "$schemas/IssueStatusesTable"
import { issuesTable } from "$schemas/IssuesTable"
import { ISSUE_STATUS_KIND } from "$types/issues"
import { KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import { documentsBucket } from "$domains/knowledge/items"
import { PROJECT_MEMBER_MANAGERS, PROJECT_USER_ROLE } from "$types/projects"
import { USER_ROLE } from "$types/roles"
import { getProjectRoles } from "$utils/auth/securityHook"
import { db } from "$utils/drizzle/transaction"
import service from "$utils/service"

const organizationUsersService = service("organizationUsers")
const projectMembersService = service("projectMembers")
const projectsService = service("projects")
const knowledgeItemsService = service("knowledgeItems")

const PERSON_COLUMNS = { id: true, name: true, avatarColor: true } as const

/** The `handler` of routes acting on one project. */
export const projectHandlerSchema = {
  type: "object",
  properties: { targetProjectId: { type: "number" } },
  required: ["targetProjectId"],
  additionalProperties: false,
} as const

export const PROJECT_ROLE_SCHEMA = { type: "string", enum: [PROJECT_USER_ROLE.ADMIN, PROJECT_USER_ROLE.MEMBER] } as const
export const PROJECT_DATE_SCHEMA = { type: ["string", "null"], pattern: "^\\d{4}-\\d{2}-\\d{2}$" } as const

export const PROJECT_MEMBERS_BODY_SCHEMA = {
  type: "array",
  maxItems: 500,
  items: {
    type: "object",
    properties: { userId: { type: "number" }, role: PROJECT_ROLE_SCHEMA },
    required: ["userId", "role"],
    additionalProperties: false,
  },
} as const

export type ProjectMemberInput = { userId: number, role: PROJECT_USER_ROLE }

/** What a listed project points to, resolved in the same query. */
export const PROJECT_WITH = {
  leadDepartment: { columns: { id: true, name: true } },
  creator: { columns: PERSON_COLUMNS },
  members: {
    columns: { role: true },
    orderBy: { id: "asc" },
    with: { organizationUser: { columns: {}, with: { user: { columns: PERSON_COLUMNS } } } },
  },
} as const

type ProjectRow = {
  id: number
  leadDepartment: { id: number, name: string }
  leadDepartmentId: number
  creatorId: number | null
  members: { role: PROJECT_USER_ROLE, organizationUser: { user: { id: number, name: string, avatarColor: AVATAR_COLOR } | null } }[]
}

type KindCounts = Record<ISSUE_STATUS_KIND, number>

type DepartmentStats = { department: { id: number, name: string }, counts: KindCounts }

const noCounts = (): KindCounts => ({ OPEN: 0, WAITING: 0, DONE: 0 })

// A project with nothing updated for this long is quiet.
const QUIET_AFTER_MS = 14 * 24 * 60 * 60 * 1000

/** Today as YYYY-MM-DD, to compare with due dates. */
export const todayKey = () => new Date().toISOString().slice(0, 10)

/** Each project's issues by department and kind, how many are late, and when one last changed. */
export const projectStats = async(projectIds: number[]) => {
  const stats = new Map<number, { byDepartment: Map<number, DepartmentStats>, late: number, lastUpdate: number }>()
  if (projectIds.length === 0) {
    return stats
  }
  const rows = await db()
    .select({
      projectId: issuesTable.projectId,
      departmentId: departmentsTable.id,
      departmentName: departmentsTable.name,
      kind: issueStatusesTable.kind,
      total: count(),
      late: sql<number>`count(*) filter (where ${issuesTable.due} < ${todayKey()} and ${issueStatusesTable.kind} <> ${ISSUE_STATUS_KIND.DONE})`.mapWith(Number),
      lastUpdate: sql<string>`max(${issuesTable.updateTimestamp})`,
    })
    .from(issuesTable)
    .innerJoin(issueStatusesTable, eq(issuesTable.statusId, issueStatusesTable.id))
    .innerJoin(departmentsTable, eq(issuesTable.departmentId, departmentsTable.id))
    .where(inArray(issuesTable.projectId, projectIds))
    .groupBy(issuesTable.projectId, departmentsTable.id, departmentsTable.name, issueStatusesTable.kind)

  for (const row of rows) {
    if (row.projectId === null) {
      continue
    }
    const entry = stats.get(row.projectId) ?? { byDepartment: new Map<number, DepartmentStats>(), late: 0, lastUpdate: 0 }
    const department = entry.byDepartment.get(row.departmentId)
      ?? { department: { id: row.departmentId, name: row.departmentName }, counts: noCounts() }
    department.counts[row.kind] += row.total
    entry.byDepartment.set(row.departmentId, department)
    entry.late += row.late
    entry.lastUpdate = Math.max(entry.lastUpdate, new Date(row.lastUpdate).getTime())
    stats.set(row.projectId, entry)
  }
  return stats
}

/** Rows with their relations as `projectSummarySchema` shows them, for `userId`. */
export const toProjectSummaries = async<T extends ProjectRow>(rows: T[], userId: number) => {
  const stats = await projectStats(rows.map(row => row.id))
  return rows.map(({ leadDepartmentId: _lead, creatorId: _creator, members, leadDepartment, ...project }) => {
    const people = members.flatMap(({ role, organizationUser: { user } }) => (user ? [{ ...user, role }] : []))
    const entry = stats.get(project.id)
    const departments = [...(entry?.byDepartment.values() ?? [])]
    const issueCounts = noCounts()
    for (const { counts } of departments) {
      for (const kind of Object.values(ISSUE_STATUS_KIND)) {
        issueCounts[kind] += counts[kind]
      }
    }
    const health = !entry
      ? "EMPTY" as const
      : entry.late > 0 ? "AT_RISK" as const : Date.now() - entry.lastUpdate < QUIET_AFTER_MS ? "ON_TRACK" as const : "QUIET" as const
    return {
      ...project,
      leadDepartment,
      members: people,
      myRole: people.find(person => person.id === userId)?.role ?? null,
      departments: [leadDepartment, ...departments.map(({ department }) => department).filter(({ id }) => id !== leadDepartment.id)],
      issueCounts,
      health,
    }
  })
}

/** The organization memberships of `userIds`, or `null` if any of them isn't an unblocked member. */
export const findMemberships = async(organizationId: number, userIds: number[]) => {
  const unique = [...new Set(userIds)]
  if (unique.length === 0) {
    return new Map<number, number>()
  }
  const memberships = await organizationUsersService.list({
    where: { organizationId, userId: { in: unique }, blocked: false },
    columns: { id: true, userId: true },
  })
  return memberships.length === unique.length
    ? new Map(memberships.map(({ id, userId }) => [userId, id]))
    : null
}

/** How many admins the project has, leaving out `exceptId`'s row when given. */
export const countProjectAdmins = (projectId: number, exceptId?: number) =>
  projectMembersService.count({
    where: { projectId, role: PROJECT_USER_ROLE.ADMIN, ...(exceptId && { id: { ne: exceptId } }) },
  })

export const projectAdminError = "A project needs at least one admin"
export const projectMemberError = "Everyone added must be an active member of the organization"
export const projectDatesError = "The end can't be before the start"

/** Whether a project's dates are in order; a project with no start begins the day it's created. */
export const datesInOrder = (startDate?: string | null, endDate?: string | null) =>
  !startDate || !endDate || startDate <= endDate

/** Whether `userId` can add and remove the project's members: its admins, or everyone in it if the project says so. */
export const canManageMembers = async(userId: number, project: { id: number, manageMembers: PROJECT_MEMBER_MANAGERS }) =>
  (await getProjectRoles(userId, project.id))
    .includes(project.manageMembers === PROJECT_MEMBER_MANAGERS.MEMBERS ? USER_ROLE.PROJECT_MEMBER : USER_ROLE.PROJECT_ADMIN)

export const projectManagerError = "This project doesn't let you change its members"

/**
 * Deletes projects with what's theirs: memberships and their knowledge space go with the rows (onDelete:
 * "cascade"), then the space's document files from storage. After the DB delete: a failure there leaves an
 * orphaned file, never a row pointing to a missing one.
 */
export const deleteProjects = async(projectIds: number[]) => {
  if (projectIds.length === 0) {
    return
  }
  const documents = await knowledgeItemsService.list({
    where: { projectId: { in: projectIds }, type: KNOWLEDGE_ITEM_TYPE.DOCUMENT },
    columns: { s3Key: true },
  })
  await projectsService.delete(projectIds)
  await Promise.allSettled(documents.flatMap(({ s3Key }) => s3Key ? [documentsBucket.bucket.deleteObject(s3Key)] : []))
}

/** The project's membership row of `userId`. */
export const findProjectMember = async(projectId: number, userId: number) => {
  const [member] = await projectMembersService.list({ where: { projectId, organizationUser: { userId } }, limit: 1 })
  return member
}
