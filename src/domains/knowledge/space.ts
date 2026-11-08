import { isAuthorized, requireRole } from "$utils/auth/securityHook"
import type { UserSchema } from "$schemas/UsersTable"
import { USER_ROLE } from "$types/roles"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import service from "$utils/service"

const departmentsService = service("departments")
const projectsService = service("projects")
const organizationUsersService = service("organizationUsers")
const departmentUsersService = service("departmentUsers")

/**
 * Every knowledge route targets one space: the organization's (`targetOrganizationId`), a department's
 * (`targetDepartmentId`) or a project's (`targetProjectId`) — exactly one of them. Allowing two would let
 * an organization member pass the read check with `targetOrganizationId` while reading a department.
 */
export const spaceHandlerSchema = {
  type: "object",
  properties: {
    targetOrganizationId: { type: "number" },
    targetDepartmentId: { type: "number" },
    targetProjectId: { type: "number" },
  },
  minProperties: 1,
  maxProperties: 1,
  additionalProperties: false,
} as const

export type SpaceHandler = { targetOrganizationId?: number, targetDepartmentId?: number, targetProjectId?: number }

// Organization space: every member reads. Department space: its members and org admins (who inherit DEPARTMENT_ADMIN).
// Project space: its members and supervision (org admins, lead department admins)
export const readSpaceSecurity = requireRole(
  USER_ROLE.ORGANIZATION_MEMBER,
  USER_ROLE.DEPARTMENT_MEMBER,
  USER_ROLE.DEPARTMENT_ADMIN,
  USER_ROLE.PROJECT_MEMBER,
)

// Organization space: org admins. Department space: its admins and org admins.
// Project space: everyone who reads it, unless the project is archived
export const writeSpaceSecurity = requireRole(USER_ROLE.ORGANIZATION_ADMIN, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.PROJECT_ACTIVE_MEMBER)

/** Whether the user writes the space a `handler` targets: the same check as the write routes'. Drafts are theirs to see. */
export const writesSpace = async(user: UserSchema | null, handler: SpaceHandler) =>
  user !== null && isAuthorized(user, writeSpaceSecurity, handler)

export type KnowledgeSpace = {
  organizationId: number
  /** Set for a department's space. */
  departmentId: number | null
  /** Set for a project's space. Both `null` is the organization space. */
  projectId: number | null
}

/** The space a request's `handler` targets, `null` if its department or project doesn't exist. */
export const resolveSpace = async(handler: SpaceHandler): Promise<KnowledgeSpace | null> => {
  if (handler.targetOrganizationId !== undefined) {
    return { organizationId: handler.targetOrganizationId, departmentId: null, projectId: null }
  }

  if (handler.targetDepartmentId !== undefined) {
    const department = await departmentsService.get(handler.targetDepartmentId)
    return department ? { organizationId: department.organizationId, departmentId: department.id, projectId: null } : null
  }

  if (handler.targetProjectId !== undefined) {
    const project = await projectsService.get(handler.targetProjectId)
    return project ? { organizationId: project.organizationId, departmentId: null, projectId: project.id } : null
  }

  return null
}

/** The spaces a user reads in an organization: its own, plus these departments' and projects'. */
export type ReadableSpaces = {
  organizationId: number
  departmentIds: number[]
  projectIds: number[]
}

/**
 * The spaces the user reads in an organization, mirroring `readSpaceSecurity`. An organization admin reads
 * every department and project; others their own departments, and the projects they're in or whose lead
 * department they administer (archived ones too: they're read-only, not hidden).
 */
export const readableSpaces = async(userId: number, organizationId: number): Promise<ReadableSpaces> => {
  const [membership] = await organizationUsersService.list({ where: { userId, organizationId, blocked: false }, limit: 1 })
  if (!membership) {
    return { organizationId, departmentIds: [], projectIds: [] }
  }

  if (membership.role === ORGANIZATION_USER_ROLE.ADMIN) {
    const [departments, projects] = await Promise.all([
      departmentsService.list({ where: { organizationId }, columns: { id: true } }),
      projectsService.list({ where: { organizationId }, columns: { id: true } }),
    ])
    return { organizationId, departmentIds: departments.map(({ id }) => id), projectIds: projects.map(({ id }) => id) }
  }

  const departmentUsers = await departmentUsersService.list({
    where: { organizationUserId: membership.id },
    columns: { departmentId: true, role: true },
  })
  const adminOf = departmentUsers.flatMap(({ departmentId, role }) => (role === DEPARTMENT_USER_ROLE.ADMIN ? [departmentId] : []))
  const projects = await projectsService.list({
    where: {
      organizationId,
      OR: [
        { members: { organizationUserId: membership.id } },
        ...adminOf.length > 0 ? [{ leadDepartmentId: { in: adminOf } }] : [],
      ],
    },
    columns: { id: true },
  })
  return { organizationId, departmentIds: departmentUsers.map(({ departmentId }) => departmentId), projectIds: projects.map(({ id }) => id) }
}

/** The `handler` that targets a space, to check a role on it (e.g. `isAuthorized`) from a row. */
export const spaceHandlerOf = (space: KnowledgeSpace): SpaceHandler =>
  space.projectId !== null
    ? { targetProjectId: space.projectId }
    : space.departmentId !== null ? { targetDepartmentId: space.departmentId } : { targetOrganizationId: space.organizationId }

/** Relational `where` matching the rows of a space. */
export const spaceWhere = (space: KnowledgeSpace) => ({
  organizationId: space.organizationId,
  departmentId: space.departmentId ?? { isNull: true as const },
  projectId: space.projectId ?? { isNull: true as const },
})

export const isInSpace = (row: KnowledgeSpace, space: KnowledgeSpace) =>
  row.organizationId === space.organizationId && row.departmentId === space.departmentId && row.projectId === space.projectId
