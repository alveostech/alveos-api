import { isOrganizationAdmin } from "$utils/auth/securityHook"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import service from "$utils/service"

const departmentsService = service("departments")
const departmentUsersService = service("departmentUsers")

export const ownMembershipError = "You can't change your own membership"
export const lastDepartmentAdminError = "A department needs at least one admin"

/**
 * Why `actorId` can't change their own membership of a department, or null if they can. Only an org admin
 * can, since their rights don't come from it, and only while the department keeps another admin. Same rule
 * as before for everyone else: nobody else changes their own membership.
 */
export const ownMembershipChangeError = async({ actorId, departmentId, membership, keepsAdminRole }: {
  actorId: number
  departmentId: number
  membership: { id: number, role: DEPARTMENT_USER_ROLE }
  /** Whether the membership is still an admin after the change. */
  keepsAdminRole: boolean
}) => {
  const department = await departmentsService.get(departmentId)
  if (!department || !(await isOrganizationAdmin(actorId, department.organizationId))) {
    return { status: 403, message: ownMembershipError }
  }
  if (membership.role === DEPARTMENT_USER_ROLE.ADMIN && !keepsAdminRole) {
    const otherAdmins = await departmentUsersService.count({
      where: { departmentId, role: DEPARTMENT_USER_ROLE.ADMIN, id: { ne: membership.id } },
    })
    if (otherAdmins === 0) {
      return { status: 409, message: lastDepartmentAdminError }
    }
  }
  return null
}
