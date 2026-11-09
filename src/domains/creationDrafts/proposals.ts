import type { OrganizationProposal, ProjectProposal } from "$types/creationDrafts"
import service from "$utils/service"

const departmentsService = service("departments")
const organizationUsersService = service("organizationUsers")

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const key = (name: string) => name.trim().toLowerCase()

/** Distinct by `keyOf`, the first one kept. */
const distinct = <T>(items: T[], keyOf: (item: T) => string) => {
  const seen = new Set<string>()
  return items.filter(item => {
    const itemKey = keyOf(item)
    if (!itemKey || seen.has(itemKey)) {
      return false
    }
    seen.add(itemKey)
    return true
  })
}

/** Ends before it starts: the end is dropped, as createProject would refuse it. */
const datesInOrder = <T extends { startDate: string | null, endDate: string | null }>(item: T): T =>
  item.startDate && item.endDate && item.endDate < item.startDate ? { ...item, endDate: null } : item

/**
 * An organization proposal (the model's, or as the person edited it) made consistent: trimmed, without
 * duplicates, emails that look like one (lowercased), and people's departments, projects' leads and
 * members only among the proposed departments and people.
 */
export const normalizeOrganizationProposal = (proposal: OrganizationProposal): OrganizationProposal => {
  const departments = distinct(proposal.departments.map(({ name, description }) => ({ name: name.trim(), description: description.trim() })), ({ name }) => key(name))
  const departmentNames = new Map(departments.map(({ name }) => [key(name), name]))
  const people = distinct(proposal.people.map(person => {
    const email = person.email?.trim().toLowerCase() ?? null
    return {
      name: person.name.trim(),
      email: email && EMAIL.test(email) ? email : null,
      role: person.role,
      departments: [...new Set(person.departments.flatMap(name => departmentNames.get(key(name)) ?? []))],
    }
  }), ({ name, email }) => email ?? `name:${key(name)}`).filter(({ name, email }) => name || email)
  const emails = new Set(people.flatMap(({ email }) => email ?? []))

  return {
    name: proposal.name?.trim() || null,
    description: proposal.description.trim(),
    departments,
    people,
    projects: distinct(proposal.projects, ({ name }) => key(name)).map(project => datesInOrder({
      name: project.name.trim(),
      description: project.description.trim(),
      leadDepartment: project.leadDepartment ? departmentNames.get(key(project.leadDepartment)) ?? null : null,
      startDate: project.startDate,
      endDate: project.endDate,
      members: [...new Set(project.members.map(email => email.trim().toLowerCase()).filter(email => emails.has(email)))],
    })),
  }
}

/** A project proposal with only the organization's departments and unblocked members, each member once. */
export const normalizeProjectProposal = async(proposal: ProjectProposal, organizationId: number): Promise<ProjectProposal> => {
  const [departments, members] = await Promise.all([
    departmentsService.list({ where: { organizationId }, columns: { id: true } }),
    organizationUsersService.list({ where: { organizationId, blocked: false }, columns: { userId: true } }),
  ])
  const departmentIds = new Set(departments.map(({ id }) => id))
  const userIds = new Set(members.map(({ userId }) => userId))

  return datesInOrder({
    name: proposal.name?.trim() || null,
    description: proposal.description.trim(),
    leadDepartmentId: proposal.leadDepartmentId && departmentIds.has(proposal.leadDepartmentId) ? proposal.leadDepartmentId : null,
    startDate: proposal.startDate,
    endDate: proposal.endDate,
    members: distinct(proposal.members.filter(({ userId }) => userIds.has(userId)), ({ userId }) => String(userId)),
  })
}
