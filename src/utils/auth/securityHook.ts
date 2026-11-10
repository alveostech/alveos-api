import type { FastifyReply, FastifyRequest } from "fastify"
import type { SecurityNode } from "$types"
import type { UserSchema } from "$schemas/UsersTable"
import { USER_ROLE } from "$types/roles"
import { ACCOUNT_ROLE } from "$types/users"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import { PROJECT_STATUS, PROJECT_USER_ROLE } from "$types/projects"
import { issueVisibleTo } from "$utils/auth/issueVisibility"
import { SUSPENDED_REASON, SUSPENDED_STATUS, isInSuspendedOrganization, suspendedOrganizationError } from "$utils/organizationSuspension"
import service from "$utils/service"

/** Body shape expected on routes that require a dynamic (`ORGANIZATION_ADMIN`/`DEPARTMENT_ADMIN`) role. */
export type HandlerTarget = {
  targetOrganizationId?: number
  targetDepartmentId?: number
  /** Stands for the issue's department, for callers that only know the issue (e.g. a link to it). */
  targetIssueId?: number
  targetProjectId?: number
  /** The issue the request acts on, from `body.issueId`: `ISSUE_SHARED` needs it to be the target. */
  actsOnIssueId?: number
}

const getHandlerTarget = (req: FastifyRequest): HandlerTarget => {
  const body = req.body as { handler?: HandlerTarget, issueId?: number } | undefined
  return { ...body?.handler, actsOnIssueId: body?.issueId }
}

// A blocked membership grants no organization or department role.
async function isOrganizationMember(userId: number, organizationId: number): Promise<boolean> {
  const [membership] = await service("organizationUsers").list({
    where: { userId, organizationId, blocked: false },
    limit: 1,
  })
  return !!membership
}

export async function isOrganizationAdmin(userId: number, organizationId: number): Promise<boolean> {
  const [membership] = await service("organizationUsers").list({
    where: { userId, organizationId, role: ORGANIZATION_USER_ROLE.ADMIN, blocked: false },
    limit: 1,
  })
  return !!membership
}

async function isDepartmentMember(userId: number, departmentId: number): Promise<boolean> {
  const [membership] = await service("departmentUsers").list({
    where: { departmentId, organizationUser: { userId, blocked: false } },
    limit: 1,
  })
  return !!membership
}

export async function isDepartmentAdmin(userId: number, departmentId: number): Promise<boolean> {
  const [directMembership] = await service("departmentUsers").list({
    where: { departmentId, role: DEPARTMENT_USER_ROLE.ADMIN, organizationUser: { userId, blocked: false } },
    limit: 1,
  })
  if (directMembership) {
    return true
  }

  const department = await service("departments").get(departmentId)
  if (!department) {
    return false
  }

  return isOrganizationAdmin(userId, department.organizationId)
}

/** Whether the user can reach a department's issues: a member, or an admin (org admins included). */
export const hasDepartmentAccess = async(userId: number, departmentId: number) =>
  await isDepartmentMember(userId, departmentId) || await isDepartmentAdmin(userId, departmentId)

/** Whether the issue was shared with the user, who must still be in its organization, unblocked. */
async function isIssueShared(userId: number, issueId: number): Promise<boolean> {
  const [share] = await service("issueShares").list({
    where: { issueId, userId, issue: { department: { organization: { organizationUsers: { userId, blocked: false } } } } },
    limit: 1,
  })
  return !!share
}

/**
 * What `userId` holds in a project. Org admins and the lead department's admins supervise it, member
 * or not. A blocked membership counts for nothing, and a missing project gives no roles.
 */
export async function getProjectRoles(userId: number, projectId: number): Promise<USER_ROLE[]> {
  const [project] = await service("projects").list({
    where: { id: projectId },
    columns: { organizationId: true, leadDepartmentId: true },
    limit: 1,
  })
  if (!project) {
    return []
  }
  if (await isOrganizationAdmin(userId, project.organizationId) || await isDepartmentAdmin(userId, project.leadDepartmentId)) {
    return [USER_ROLE.PROJECT_MEMBER, USER_ROLE.PROJECT_ADMIN]
  }
  const [member] = await service("projectMembers").list({
    where: { projectId, organizationUser: { userId, blocked: false } },
    columns: { role: true },
    limit: 1,
  })
  if (!member) {
    return []
  }
  return member.role === PROJECT_USER_ROLE.ADMIN ? [USER_ROLE.PROJECT_MEMBER, USER_ROLE.PROJECT_ADMIN] : [USER_ROLE.PROJECT_MEMBER]
}

/**
 * The department `target` points to: `targetDepartmentId`, or the department of `targetIssueId`.
 * `undefined` without either, or for an issue that doesn't exist.
 */
export async function resolveTargetDepartmentId(target: HandlerTarget): Promise<number | undefined> {
  if (target.targetDepartmentId) {
    return target.targetDepartmentId
  }
  if (!target.targetIssueId) {
    return undefined
  }
  const [issue] = await service("issues").list({ where: { id: target.targetIssueId }, columns: { departmentId: true }, limit: 1 })
  return issue?.departmentId
}

/**
 * Computes every `USER_ROLE` `user` holds towards `target`.
 * Add a new role by adding one resolver here — `securityHook`/`evaluate` never change.
 */
async function getUserRoles(user: UserSchema, target: HandlerTarget): Promise<USER_ROLE[]> {
  const roles: USER_ROLE[] = []

  if (user.role === ACCOUNT_ROLE.CUSTOMER) {
    roles.push(USER_ROLE.CUSTOMER_ACCOUNT)
  }

  if (user.role === ACCOUNT_ROLE.STAFF) {
    roles.push(USER_ROLE.STAFF_ACCOUNT)
  }

  if (target.targetOrganizationId) {
    if (await isOrganizationMember(user.id, target.targetOrganizationId)) {
      roles.push(USER_ROLE.ORGANIZATION_MEMBER)
    }
    if (await isOrganizationAdmin(user.id, target.targetOrganizationId)) {
      roles.push(USER_ROLE.ORGANIZATION_ADMIN)
    }
  }

  const departmentId = await resolveTargetDepartmentId(target)
  if (departmentId) {
    if (await isDepartmentMember(user.id, departmentId)) {
      roles.push(USER_ROLE.DEPARTMENT_MEMBER)
    }
    if (await isDepartmentAdmin(user.id, departmentId)) {
      roles.push(USER_ROLE.DEPARTMENT_ADMIN)
    }
  }

  if (target.targetProjectId) {
    const projectRoles = await getProjectRoles(user.id, target.targetProjectId)
    roles.push(...projectRoles)
    // an archived project is read-only
    if (projectRoles.length > 0) {
      const active = await service("projects").count({ where: { id: target.targetProjectId, status: { ne: PROJECT_STATUS.ARCHIVED } } })
      if (active > 0) {
        roles.push(USER_ROLE.PROJECT_ACTIVE_MEMBER)
      }
    }
  }

  // Being in the department isn't enough for an issue of a project: the same rule the listings use.
  const issueId = target.targetIssueId ?? target.actsOnIssueId
  if (issueId && roles.includes(USER_ROLE.DEPARTMENT_MEMBER) && !roles.includes(USER_ROLE.DEPARTMENT_ADMIN)) {
    const visible = await service("issues").count({ where: { id: issueId, ...issueVisibleTo(user.id) } })
    if (visible === 0) {
      roles.splice(roles.indexOf(USER_ROLE.DEPARTMENT_MEMBER), 1)
    }
  }

  // Only for the shared issue itself: routes look the issue up by `body.issueId` inside the
  // department the handler resolved to, so any other id there would open the department's issues.
  const { targetIssueId, actsOnIssueId = targetIssueId } = target
  if (targetIssueId && actsOnIssueId === targetIssueId) {
    if (await isIssueShared(user.id, targetIssueId)) {
      roles.push(USER_ROLE.ISSUE_SHARED)
    }
    const [issue] = await service("issues").list({ where: { id: targetIssueId }, columns: { projectId: true }, limit: 1 })
    if (issue?.projectId && (await getProjectRoles(user.id, issue.projectId)).length > 0) {
      roles.push(USER_ROLE.PROJECT_ISSUE)
    }
  }

  return roles
}

function evaluate(node: SecurityNode, userRoles: USER_ROLE[]): boolean {
  switch (node.type) {
    case "req":
      return userRoles.includes(node.role)
    case "and":
      return node.conditions.every(condition => evaluate(condition, userRoles))
    case "or":
      return node.conditions.some(condition => evaluate(condition, userRoles))
  }
}

export const archivedDepartmentError = "This department is archived: its issues are read-only until an organization admin restores it"

// operations that only read: what an archived department still allows (operationIds and MCP tool names start with a verb)
const READ_OPERATION = /^(get|list|search|find|read|download|count)(?=[A-Z_]|$)/

/** Whether an operation (a route's `operationId`, an MCP tool's name) only reads. */
export const isReadOperation = (operation: string | undefined) => operation !== undefined && READ_OPERATION.test(operation)

/** Whether `target` points to an archived department, directly or through one of its issues. */
export const isInArchivedDepartment = async(target: HandlerTarget) => {
  const departmentId = await resolveTargetDepartmentId(target)
  if (!departmentId) {
    return false
  }
  return await service("departments").count({ where: { id: departmentId, archivedAt: { isNotNull: true } } }) > 0
}

/**
 * Whether `user` satisfies `security` towards `target`: the check `securityHook` runs on a route,
 * for callers outside a route (the MCP tools).
 */
export const isAuthorized = async(user: UserSchema, security: SecurityNode, target: HandlerTarget) =>
  evaluate(security, await getUserRoles(user, target))

/**
 * Global preHandler enforcing route-level authorization.
 * Reads `routeOptions.config.security` — routes without it stay public.
 */
export async function securityHook(req: FastifyRequest, reply: FastifyReply): Promise<FastifyReply | undefined> {
  const security = req.routeOptions.config.security

  if (!security) {
    return
  }

  // signed-out only: someone signed in has no business logging in or using an invite/reset link
  if (security === "guest") {
    return req.user ? reply.status(403).send({ message: "Already signed in" }) : undefined
  }

  // In an async hook, returning the reply is what stops the request: a bare `reply.send()`
  // answers 401/403 but lets Fastify go on and still run the route's handler.
  if (!req.user) {
    return reply.status(401).send({ message: "Unauthorized" })
  }

  if (security === true) {
    return
  }

  const target = getHandlerTarget(req)
  if (!await isAuthorized(req.user, security, target)) {
    return reply.status(403).send({ message: "Forbidden" })
  }

  const { operationId } = req.routeOptions.schema as { operationId?: string } | undefined ?? {}
  if (isReadOperation(operationId)) {
    return
  }

  // an organization blocked by the staff is read-only: anything else acting in it is refused, whoever asks
  if (await isInSuspendedOrganization(target)) {
    return reply.status(SUSPENDED_STATUS).send({ message: suspendedOrganizationError, reason: SUSPENDED_REASON })
  }

  // an archived department is read-only: anything else it's the target of is refused, whoever asks
  if (await isInArchivedDepartment(target)) {
    return reply.status(409).send({ message: archivedDepartmentError })
  }
}

// #region Helpers

/**
 * Single role requirement.
 * req(USER_ROLE.STAFF_ACCOUNT)
 */
const req = (role: USER_ROLE): SecurityNode => ({ type: "req", role })

/**
 * All conditions must pass.
 * and(req(USER_ROLE.STAFF_ACCOUNT), req(USER_ROLE.ORGANIZATION_ADMIN))
 */
const and = (...conditions: SecurityNode[]): SecurityNode => ({ type: "and", conditions })

/**
 * At least one condition must pass.
 * or(req(USER_ROLE.STAFF_ACCOUNT), req(USER_ROLE.ORGANIZATION_ADMIN))
 */
const or = (...conditions: SecurityNode[]): SecurityNode => ({ type: "or", conditions })

export const Sec = { req, and, or }

// #endregion

/** `config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT, USER_ROLE.ORGANIZATION_ADMIN) }` — any of the given roles. For AND/nested conditions, use `Sec` directly. */
export const requireRole = (...roles: USER_ROLE[]): SecurityNode => or(...roles.map(req))

/** `config: { security: requireAuth() }` — require auth only, any role. */
export const requireAuth = (): true => true

/** `config: { security: requireGuest() }` — signed-out callers only (403 when signed in), e.g. login. */
export const requireGuest = (): "guest" => "guest"
