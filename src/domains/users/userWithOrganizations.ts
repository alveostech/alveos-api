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
        departmentUsers: { with: { department: true } },
      },
    },
  },
})
