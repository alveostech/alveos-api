import { hashPassword } from "$utils/auth/password"
import service from "$utils/service"
import { DEPARTMENT_TEMPLATE } from "$types/issues"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"
import { ACCOUNT_ROLE, AVATAR_COLOR } from "$types/users"
import { createDepartment } from "$domains/departments/createDepartment"
import { CommandHandler } from "./config"
import seedContentCommandHandler from "./seedContentCommand"

// Small, consistent organizations to log into (every password is "password"). Not random: random
// rows can't follow the rules that live in code, e.g. a department member belongs to the department's
// organization, so a random seed leaves everyone without departments.

// `role`: CUSTOMER when left out
type SeedPerson = { name: string, email: string, avatarColor: AVATAR_COLOR, role?: ACCOUNT_ROLE }

type SeedOrganization = {
  name: string
  people: { email: string, role: ORGANIZATION_USER_ROLE }[]
  // people listed in neither `admins` nor `members` aren't in the department
  departments: { name: string, template: DEPARTMENT_TEMPLATE, admins: string[], members: string[] }[]
}

const USERS: SeedPerson[] = [
  { name: "Ada Admin", email: "admin@alveos.local", avatarColor: AVATAR_COLOR.VIOLET },
  { name: "Sam Support", email: "support@alveos.local", avatarColor: AVATAR_COLOR.CYAN },
  { name: "Dev Developer", email: "dev@alveos.local", avatarColor: AVATAR_COLOR.EMERALD },
  { name: "Olly Operations", email: "ops@alveos.local", avatarColor: AVATAR_COLOR.ORANGE },
  { name: "Nora Northwind", email: "nora@northwind.local", avatarColor: AVATAR_COLOR.PINK },
  { name: "Finn Finance", email: "finn@northwind.local", avatarColor: AVATAR_COLOR.SKY },
  // UTILITY_USER: admin of one organization and a plain member of the other, with a mix of
  // department roles in both, to try every access level from a single login
  { name: "Utility User", email: "utility@alveos.local", avatarColor: AVATAR_COLOR.PURPLE },
  // Alveos staff, in no organization: opens on the staff dashboard
  { name: "Stella Staff", email: "staff@alveos.local", avatarColor: AVATAR_COLOR.BLUE, role: ACCOUNT_ROLE.STAFF },
]

const ORGANIZATIONS: SeedOrganization[] = [
  {
    name: "Alveos Demo",
    people: [
      { email: "admin@alveos.local", role: ORGANIZATION_USER_ROLE.ADMIN },
      { email: "support@alveos.local", role: ORGANIZATION_USER_ROLE.MEMBER },
      { email: "dev@alveos.local", role: ORGANIZATION_USER_ROLE.MEMBER },
      { email: "ops@alveos.local", role: ORGANIZATION_USER_ROLE.MEMBER },
      { email: "utility@alveos.local", role: ORGANIZATION_USER_ROLE.ADMIN },
    ],
    // everyone joins every department (the sidebar lists only direct memberships), as admins of the
    // one they lead; the organization admin administers all of them
    departments: [
      {
        name: "Support",
        template: DEPARTMENT_TEMPLATE.SUPPORT,
        admins: ["admin@alveos.local", "support@alveos.local", "utility@alveos.local"],
        members: ["dev@alveos.local", "ops@alveos.local"],
      },
      {
        name: "Development",
        template: DEPARTMENT_TEMPLATE.DEVELOPMENT,
        admins: ["admin@alveos.local", "dev@alveos.local", "utility@alveos.local"],
        members: ["support@alveos.local", "ops@alveos.local"],
      },
      {
        name: "Operations",
        template: DEPARTMENT_TEMPLATE.OPERATIONS,
        admins: ["admin@alveos.local", "ops@alveos.local"],
        members: ["support@alveos.local", "dev@alveos.local", "utility@alveos.local"],
      },
    ],
  },
  {
    name: "Northwind Logistics",
    people: [
      { email: "nora@northwind.local", role: ORGANIZATION_USER_ROLE.ADMIN },
      { email: "finn@northwind.local", role: ORGANIZATION_USER_ROLE.MEMBER },
      { email: "utility@alveos.local", role: ORGANIZATION_USER_ROLE.MEMBER },
    ],
    departments: [
      {
        name: "Customer Care",
        template: DEPARTMENT_TEMPLATE.SUPPORT,
        admins: ["nora@northwind.local", "utility@alveos.local"],
        members: ["finn@northwind.local"],
      },
      {
        name: "Platform",
        template: DEPARTMENT_TEMPLATE.DEVELOPMENT,
        admins: ["nora@northwind.local"],
        members: ["utility@alveos.local"],
      },
      {
        name: "Warehouse",
        template: DEPARTMENT_TEMPLATE.OPERATIONS,
        admins: ["nora@northwind.local"],
        members: ["finn@northwind.local", "utility@alveos.local"],
      },
      // the utility user isn't in it, to see a department of their organization they can't open
      {
        name: "Finance",
        template: DEPARTMENT_TEMPLATE.BLANK,
        admins: ["nora@northwind.local", "finn@northwind.local"],
        members: [],
      },
    ],
  },
]

const seedOrganization = async({ name, people, departments }: SeedOrganization, userIds: Map<string, number>) => {
  const organization = await service("organizations").insert({ name })
  const memberships = new Map<string, number>()
  for (const { email, role } of people) {
    const membership = await service("organizationUsers").insert({ organizationId: organization.id, userId: userIds.get(email) ?? 0, role })
    memberships.set(email, membership.id)
  }

  for (const { name, template, admins, members } of departments) {
    const { data: department, error } = await createDepartment({ organizationId: organization.id, name, template })
    if (error) {
      throw new Error(`Couldn't seed the ${name} department: ${error.message}`)
    }
    const departmentUser = (email: string, role: DEPARTMENT_USER_ROLE) => ({
      departmentId: department.id,
      organizationUserId: memberships.get(email) ?? 0,
      role,
    })
    await service("departmentUsers").insert([
      ...admins.map(email => departmentUser(email, DEPARTMENT_USER_ROLE.ADMIN)),
      ...members.map(email => departmentUser(email, DEPARTMENT_USER_ROLE.MEMBER)),
    ])
  }
}

const seedCommandHandler: CommandHandler = async() => {
  const passwordHash = await hashPassword("password")

  const userIds = new Map<string, number>()
  for (const { name, email, avatarColor, role } of USERS) {
    const user = await service("users").insert({ name, email, avatarColor, passwordHash, role })
    userIds.set(email, user.id)
  }

  for (const organization of ORGANIZATIONS) {
    await seedOrganization(organization, userIds)
  }

  // the base seed stops at the skeleton (users, organizations, departments and their memberships);
  // seedContentCommand fills it with projects, issues, knowledge and AI usage
  await seedContentCommandHandler([])
}

export default seedCommandHandler
