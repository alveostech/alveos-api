import service from "$utils/service"

const usersService = service("users")

/** A user with their organization (and department) memberships: `/auth/me` and the MCP `whoami` tool. */
export const getUserWithOrganizations = (userId: number) => usersService.getOrFail(userId, {
  with: {
    // blocked memberships are hidden: the organization shouldn't appear in the switcher
    organizationUsers: {
      where: { blocked: false },
      with: {
        organization: true,
        // an archived department is out of the person's departments: it's in the organization's archive
        departmentUsers: { where: { department: { archivedAt: { isNull: true } } }, with: { department: true } },
      },
    },
  },
})
