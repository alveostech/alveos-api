import { hashPassword } from "$utils/auth/password"
import service from "$utils/service"
import { DEPARTMENT_TEMPLATE } from "$types/issues"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"
import { AVATAR_COLOR } from "$types/users"
import { createDepartment } from "$domains/departments/createDepartment"
import { CommandHandler } from "./config"

// A small, consistent organization to log into (every password is "password"). Not random: random
// rows can't follow the rules that live in code, e.g. a department member belongs to the department's
// organization, so a random seed leaves everyone without departments.
const PEOPLE = [
  { name: "Ada Admin", email: "admin@alveos.local", avatarColor: AVATAR_COLOR.VIOLET, role: ORGANIZATION_USER_ROLE.ADMIN },
  { name: "Sam Support", email: "support@alveos.local", avatarColor: AVATAR_COLOR.CYAN, role: ORGANIZATION_USER_ROLE.MEMBER },
  { name: "Dev Developer", email: "dev@alveos.local", avatarColor: AVATAR_COLOR.EMERALD, role: ORGANIZATION_USER_ROLE.MEMBER },
  { name: "Olly Operations", email: "ops@alveos.local", avatarColor: AVATAR_COLOR.ORANGE, role: ORGANIZATION_USER_ROLE.MEMBER },
] as const

// each member leads the department named after them
const DEPARTMENTS = [
  { name: "Support", template: DEPARTMENT_TEMPLATE.SUPPORT, lead: "support@alveos.local" },
  { name: "Development", template: DEPARTMENT_TEMPLATE.DEVELOPMENT, lead: "dev@alveos.local" },
  { name: "Operations", template: DEPARTMENT_TEMPLATE.OPERATIONS, lead: "ops@alveos.local" },
] as const

const seedCommandHandler: CommandHandler = async() => {
  const passwordHash = await hashPassword("password")

  const organization = await service("organizations").insert({ name: "Alveos Demo" })
  const memberships = new Map<string, number>()
  for (const { name, email, avatarColor, role } of PEOPLE) {
    const user = await service("users").insert({ name, email, avatarColor, passwordHash })
    const membership = await service("organizationUsers").insert({ organizationId: organization.id, userId: user.id, role })
    memberships.set(email, membership.id)
  }

  for (const { name, template, lead } of DEPARTMENTS) {
    const { data: department, error } = await createDepartment({ organizationId: organization.id, name, template })
    if (error) {
      throw new Error(`Couldn't seed the ${name} department: ${error.message}`)
    }
    // everyone joins every department (the sidebar lists only direct memberships), as admins of the
    // one they lead; the organization admin administers all of them
    await service("departmentUsers").insert(PEOPLE.map(person => ({
      departmentId: department.id,
      organizationUserId: memberships.get(person.email) ?? 0,
      role: person.email === lead || person.role === ORGANIZATION_USER_ROLE.ADMIN ? DEPARTMENT_USER_ROLE.ADMIN : DEPARTMENT_USER_ROLE.MEMBER,
    })))
  }
}

export default seedCommandHandler
