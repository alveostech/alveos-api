import { DEPARTMENT_USER_ROLE } from "$types/departments"
import service from "$utils/service"

const departmentsService = service("departments")

export const departmentRoleSchema = { type: "string", enum: [DEPARTMENT_USER_ROLE.ADMIN, DEPARTMENT_USER_ROLE.MEMBER] } as const

/** A member's departments and their role in each, as a route body field. */
export const departmentAssignmentsSchema = {
  type: "array",
  items: {
    type: "object",
    properties: {
      departmentId: { type: "number" },
      role: departmentRoleSchema,
    },
    required: ["departmentId", "role"],
  },
} as const

/**
 * Checks requested department assignments against an organization: each department once, all of
 * them the organization's own. Returns those departments, or the error to answer with.
 */
export const checkDepartmentAssignments = async(organizationId: number, requested: { departmentId: number }[]) => {
  const requestedIds = requested.map(({ departmentId }) => departmentId)
  if (new Set(requestedIds).size !== requestedIds.length) {
    return { error: { status: 400 as const, message: "Each department can only appear once" } }
  }

  const departments = await departmentsService.mGet(requestedIds)
  const ownDepartments = departments.flatMap(department =>
    department && department.organizationId === organizationId ? [department] : [],
  )
  if (ownDepartments.length !== requestedIds.length) {
    return { error: { status: 404 as const, message: "Department not found" } }
  }

  return { departments: ownDepartments }
}
