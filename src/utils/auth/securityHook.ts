import type { FastifyReply, FastifyRequest } from "fastify"
import type { SecurityNode } from "$types"
import { USER_ROLE } from "$types/roles"
import { ACCOUNT_ROLE } from "$types/users"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import service from "$utils/service"

/** Body shape expected on routes that require a dynamic (`ORGANIZATION_ADMIN`/`DEPARTMENT_ADMIN`) role. */
type HandlerTarget = {
  targetOrganizationId?: number
  targetDepartmentId?: number
}

const getHandlerTarget = (req: FastifyRequest): HandlerTarget => {
  const body = req.body as { handler?: HandlerTarget } | undefined
  return body?.handler ?? {}
}

// A blocked membership grants no organization or department role.
async function isOrganizationMember(userId: number, organizationId: number): Promise<boolean> {
  const [membership] = await service("organizationUsers").list({
    where: { userId, organizationId, blocked: false },
    limit: 1,
  })
  return !!membership
}

async function isOrganizationAdmin(userId: number, organizationId: number): Promise<boolean> {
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

async function isDepartmentAdmin(userId: number, departmentId: number): Promise<boolean> {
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

/**
 * Computes every `USER_ROLE` the current request's user holds.
 * Add a new role by adding one resolver here — `securityHook`/`evaluate` never change.
 */
async function getUserRoles(req: FastifyRequest): Promise<USER_ROLE[]> {
  const { user } = req
  if (!user) {
    return []
  }

  const roles: USER_ROLE[] = []
  const target = getHandlerTarget(req)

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

  if (target.targetDepartmentId) {
    if (await isDepartmentMember(user.id, target.targetDepartmentId)) {
      roles.push(USER_ROLE.DEPARTMENT_MEMBER)
    }
    if (await isDepartmentAdmin(user.id, target.targetDepartmentId)) {
      roles.push(USER_ROLE.DEPARTMENT_ADMIN)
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

  const userRoles = await getUserRoles(req)

  if (evaluate(security, userRoles)) {
    return
  }

  return reply.status(403).send({ message: "Forbidden" })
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
