import { DEPARTMENT_USER_ROLE } from "$types/departments"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"

/**
 * Who sees an issue, for the `where` of a query on issues. An issue outside any project follows its
 * department, so it passes here. One in a project is for its members, its supervision and the
 * department's admins, plus anyone it directly involves: assigned, owning a checklist item,
 * mentioned, or sharing it. The issue listings and `getUserRoles` both use it.
 */
export const issueVisibleTo = (userId: number) => {
  const me = { userId, blocked: false }
  const adminOf = { departmentUsers: { role: DEPARTMENT_USER_ROLE.ADMIN, organizationUser: me } }
  return {
    OR: [
      { projectId: { isNull: true as const } },
      { assigneeId: userId },
      { checklistItems: { assigneeId: userId } },
      { mentions: { userId } },
      { shares: { userId } },
      { project: { members: { organizationUser: me } } },
      { project: { leadDepartment: adminOf } },
      { department: adminOf },
      { department: { organization: { organizationUsers: { ...me, role: ORGANIZATION_USER_ROLE.ADMIN } } } },
    ],
  }
}

/**
 * Issues `userId` can reach through a department or project, for the "my" listings: not what was shared with
 * them, nor what's in an archived department.
 */
export const issueInReachOf = (userId: number) => {
  const me = { userId, blocked: false }
  const active = { archivedAt: { isNull: true as const } }
  return {
    OR: [
      { department: { ...active, departmentUsers: { organizationUser: me } } },
      { department: active, project: { members: { organizationUser: me } } },
    ],
  }
}
