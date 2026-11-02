import { and, count, eq, inArray, ne } from "drizzle-orm"
import { departmentsTable } from "$schemas/DepartmentsTable"
import { issueSharesTable } from "$schemas/IssueSharesTable"
import { issueStatusesTable } from "$schemas/IssueStatusesTable"
import { issuesTable } from "$schemas/IssuesTable"
import { ISSUE_STATUS_KIND } from "$types/issues"
import { db } from "$utils/drizzle/transaction"

// Counts for the people and department listings. "Open" means not Done: open or waiting.

/** Where the counted issues live: an organization's departments, or one department. */
type IssueScope = { organizationId: number } | { departmentId: number }

const inScope = (scope: IssueScope) =>
  "departmentId" in scope ? eq(issuesTable.departmentId, scope.departmentId) : eq(departmentsTable.organizationId, scope.organizationId)

/** How many open issues are assigned to each of the users, inside `scope`, by user id; a user with none is missing. */
export const openAssignedCounts = async(userIds: number[], scope: IssueScope) => {
  if (userIds.length === 0) {
    return new Map<number, number>()
  }
  const rows = await db()
    .select({ assigneeId: issuesTable.assigneeId, count: count() })
    .from(issuesTable)
    .innerJoin(issueStatusesTable, eq(issuesTable.statusId, issueStatusesTable.id))
    .innerJoin(departmentsTable, eq(issuesTable.departmentId, departmentsTable.id))
    .where(and(inArray(issuesTable.assigneeId, userIds), ne(issueStatusesTable.kind, ISSUE_STATUS_KIND.DONE), inScope(scope)))
    .groupBy(issuesTable.assigneeId)
  return new Map(rows.flatMap(row => (row.assigneeId === null ? [] : [[row.assigneeId, row.count] as const])))
}

/** Each department's open and total issues, by department id; a department with none is missing. */
export const departmentIssueCounts = async(departmentIds: number[]) => {
  if (departmentIds.length === 0) {
    return new Map<number, { open: number, total: number }>()
  }
  const rows = await db()
    .select({ departmentId: issuesTable.departmentId, kind: issueStatusesTable.kind, count: count() })
    .from(issuesTable)
    .innerJoin(issueStatusesTable, eq(issuesTable.statusId, issueStatusesTable.id))
    .where(inArray(issuesTable.departmentId, departmentIds))
    .groupBy(issuesTable.departmentId, issueStatusesTable.kind)
  const counts = new Map<number, { open: number, total: number }>()
  for (const { departmentId, kind, count: rowCount } of rows) {
    const entry = counts.get(departmentId) ?? { open: 0, total: 0 }
    entry.total += rowCount
    entry.open += kind === ISSUE_STATUS_KIND.DONE ? 0 : rowCount
    counts.set(departmentId, entry)
  }
  return counts
}

/** The issues of the organization shared with each of the users, per department they come from, by user id. */
export const sharedIssueCounts = async(userIds: number[], organizationId: number) => {
  const shared = new Map<number, { department: { id: number, name: string }, count: number }[]>()
  if (userIds.length === 0) {
    return shared
  }
  const rows = await db()
    .select({ userId: issueSharesTable.userId, departmentId: departmentsTable.id, departmentName: departmentsTable.name, count: count() })
    .from(issueSharesTable)
    .innerJoin(issuesTable, eq(issueSharesTable.issueId, issuesTable.id))
    .innerJoin(departmentsTable, eq(issuesTable.departmentId, departmentsTable.id))
    .where(and(inArray(issueSharesTable.userId, userIds), eq(departmentsTable.organizationId, organizationId)))
    .groupBy(issueSharesTable.userId, departmentsTable.id, departmentsTable.name)
    .orderBy(departmentsTable.name)
  for (const { userId, departmentId, departmentName, count: rowCount } of rows) {
    shared.set(userId, [...shared.get(userId) ?? [], { department: { id: departmentId, name: departmentName }, count: rowCount }])
  }
  return shared
}
