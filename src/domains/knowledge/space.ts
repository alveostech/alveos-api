import { isAuthorized, requireRole } from "$utils/auth/securityHook"
import type { UserSchema } from "$schemas/UsersTable"
import { USER_ROLE } from "$types/roles"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"
import service from "$utils/service"

const departmentsService = service("departments")
const organizationUsersService = service("organizationUsers")
const departmentUsersService = service("departmentUsers")

/**
 * Every knowledge route targets one space: the organization's (`targetOrganizationId`) or a
 * department's (`targetDepartmentId`) — exactly one of the two. Allowing both would let an
 * organization member pass the read check with `targetOrganizationId` while reading a department.
 */
export const spaceHandlerSchema = {
  type: "object",
  properties: {
    targetOrganizationId: { type: "number" },
    targetDepartmentId: { type: "number" },
  },
  minProperties: 1,
  maxProperties: 1,
  additionalProperties: false,
} as const

// Organization space: every member reads. Department space: its members and org admins (who inherit DEPARTMENT_ADMIN)
export const readSpaceSecurity = requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN)

// Organization space: org admins. Department space: its admins and org admins
export const writeSpaceSecurity = requireRole(USER_ROLE.ORGANIZATION_ADMIN, USER_ROLE.DEPARTMENT_ADMIN)

/** Whether the user writes the space a `handler` targets: the same check as the write routes'. Drafts are theirs to see. */
export const writesSpace = async(user: UserSchema | null, handler: { targetOrganizationId?: number, targetDepartmentId?: number }) =>
  user !== null && isAuthorized(user, writeSpaceSecurity, handler)

export type KnowledgeSpace = {
  organizationId: number
  /** `null` for the organization space. */
  departmentId: number | null
}

/** The space a request's `handler` targets, `null` if its department doesn't exist. */
export const resolveSpace = async(handler: { targetOrganizationId?: number, targetDepartmentId?: number }): Promise<KnowledgeSpace | null> => {
  if (handler.targetOrganizationId !== undefined) {
    return { organizationId: handler.targetOrganizationId, departmentId: null }
  }

  if (handler.targetDepartmentId !== undefined) {
    const department = await departmentsService.get(handler.targetDepartmentId)
    return department ? { organizationId: department.organizationId, departmentId: department.id } : null
  }

  return null
}

/**
 * The departments whose space the user reads in an organization (on top of the organization's own space):
 * every department for an organization admin, their own departments otherwise. Mirrors `readSpaceSecurity`.
 */
export const readableDepartmentIds = async(userId: number, organizationId: number): Promise<number[]> => {
  const [membership] = await organizationUsersService.list({ where: { userId, organizationId, blocked: false }, limit: 1 })
  if (!membership) {
    return []
  }

  if (membership.role === ORGANIZATION_USER_ROLE.ADMIN) {
    const departments = await departmentsService.list({ where: { organizationId }, columns: { id: true } })
    return departments.map(({ id }) => id)
  }

  const departmentUsers = await departmentUsersService.list({ where: { organizationUserId: membership.id }, columns: { departmentId: true } })
  return departmentUsers.map(({ departmentId }) => departmentId)
}

/** Relational `where` matching the rows of a space. */
export const spaceWhere = (space: KnowledgeSpace) => ({
  organizationId: space.organizationId,
  departmentId: space.departmentId ?? { isNull: true as const },
})

export const isInSpace = (row: KnowledgeSpace, space: KnowledgeSpace) =>
  row.organizationId === space.organizationId && row.departmentId === space.departmentId
