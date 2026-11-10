import { Column, type SQL, eq, is, sql } from "drizzle-orm"
import { departmentsTable, issuesTable, organizationsTable, projectsTable } from "$schemas"
import type { HandlerTarget } from "$utils/auth/securityHook"
import { db } from "$utils/drizzle"
import { qualified } from "$utils/drizzle/qualified"

/** What a write to a blocked organization is answered: 423, with this message and reason. */
export const SUSPENDED_STATUS = 423
export const SUSPENDED_REASON = "ORGANIZATION_SUSPENDED"
export const suspendedOrganizationError = "This organization is suspended: it's read-only until the Alveos staff unblocks it"

// Every write and AI call reads it: a block shows on this instance at once (the cache is cleared), on the others within this
const CACHE_MS = 30_000

const cache = new Map<number, { blocked: Promise<boolean>, until: number }>()

/** Whether the organization is blocked by the staff. A missing one isn't. */
export const isOrganizationSuspended = (organizationId: number) => {
  const now = Date.now()
  const cached = cache.get(organizationId)
  if (cached && cached.until > now) {
    return cached.blocked
  }

  const blocked = db()
    .select({ blockedAt: organizationsTable.blockedAt })
    .from(organizationsTable)
    .where(eq(organizationsTable.id, organizationId))
    .then(([row]) => !!row?.blockedAt)
  blocked.catch(() => cache.delete(organizationId))
  cache.set(organizationId, { blocked, until: now + CACHE_MS })
  return blocked
}

/** Forgets what's cached about an organization: called when the staff blocks or unblocks it. */
export const forgetOrganizationSuspension = (organizationId: number) => cache.delete(organizationId)

/**
 * The organization a request's `handler` acts in: named, or the one of its department, issue or project.
 * `undefined` when it names none of them, or one that doesn't exist.
 */
export const resolveTargetOrganizationId = async(target: HandlerTarget): Promise<number | undefined> => {
  if (target.targetOrganizationId) {
    return target.targetOrganizationId
  }
  if (target.targetDepartmentId) {
    const [department] = await db()
      .select({ organizationId: departmentsTable.organizationId })
      .from(departmentsTable)
      .where(eq(departmentsTable.id, target.targetDepartmentId))
    return department?.organizationId
  }
  if (target.targetIssueId) {
    const [issue] = await db()
      .select({ organizationId: departmentsTable.organizationId })
      .from(issuesTable)
      .innerJoin(departmentsTable, eq(departmentsTable.id, issuesTable.departmentId))
      .where(eq(issuesTable.id, target.targetIssueId))
    return issue?.organizationId
  }
  if (target.targetProjectId) {
    const [project] = await db()
      .select({ organizationId: projectsTable.organizationId })
      .from(projectsTable)
      .where(eq(projectsTable.id, target.targetProjectId))
    return project?.organizationId
  }
  return undefined
}

/** Whether `target` acts in a blocked organization. */
export const isInSuspendedOrganization = async(target: HandlerTarget) => {
  const organizationId = await resolveTargetOrganizationId(target)
  return organizationId !== undefined && await isOrganizationSuspended(organizationId)
}

/**
 * A condition for the workers' queries: the row's organization (a column, or a subquery giving it) isn't
 * blocked. Its work is left where it is, and taken up once the organization is unblocked.
 */
export const notInSuspendedOrganization = (organizationId: Column | SQL) => sql`not exists (
  select 1 from ${organizationsTable}
  where ${qualified(organizationsTable.id)} = ${is(organizationId, Column) ? qualified(organizationId) : organizationId}
    and ${qualified(organizationsTable.blockedAt)} is not null
)`
