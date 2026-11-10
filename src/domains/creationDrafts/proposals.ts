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

// The model's tool input follows the schema only loosely: a field can be missing (it sent only what changed) or of
// another type. These read it as unknown: a missing field keeps the current proposal's value, a wrong one is dropped.

type Loose = Record<string, unknown>

const isObject = (value: unknown): value is Loose => typeof value === "object" && value !== null && !Array.isArray(value)
const text = (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback)
const textOrNull = (value: unknown) => (typeof value === "string" && value.trim() ? value : null)
const texts = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [])
const objects = (value: unknown) => (Array.isArray(value) ? value.filter(isObject) : [])
const role = (value: unknown) => (value === "ADMIN" ? "ADMIN" as const : "MEMBER" as const)
const date = (value: unknown) => (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null)
/** The input's value when it has the field, the current one otherwise. */
const field = <T>(input: Loose, name: string, read: (value: unknown) => T, current: T) => (name in input ? read(input[name]) : current)

/** An organization proposal from the model's tool input, over `current`; null when it isn't an object at all. */
export const readOrganizationProposal = (input: unknown, current: OrganizationProposal | null): OrganizationProposal | null => {
  if (!isObject(input)) {
    return null
  }
  return {
    name: field(input, "name", textOrNull, current?.name ?? null),
    description: field(input, "description", value => text(value), current?.description ?? ""),
    departments: field(input, "departments", value => objects(value).map(department => ({
      name: text(department.name),
      description: text(department.description),
    })), current?.departments ?? []),
    people: field(input, "people", value => objects(value).map(person => ({
      name: text(person.name),
      email: textOrNull(person.email),
      role: role(person.role),
      departments: texts(person.departments),
    })), current?.people ?? []),
    projects: field(input, "projects", value => objects(value).map(project => ({
      name: text(project.name),
      description: text(project.description),
      completed: project.completed === true,
      leadDepartment: textOrNull(project.leadDepartment),
      startDate: date(project.startDate),
      endDate: date(project.endDate),
      members: texts(project.members),
    })), current?.projects ?? []),
  }
}

/** A project proposal from the model's tool input, over `current`; null when it isn't an object at all. */
export const readProjectProposal = (input: unknown, current: ProjectProposal | null): ProjectProposal | null => {
  if (!isObject(input)) {
    return null
  }
  return {
    name: field(input, "name", textOrNull, current?.name ?? null),
    description: field(input, "description", value => text(value), current?.description ?? ""),
    leadDepartmentId: field(input, "leadDepartmentId", value => (typeof value === "number" ? value : null), current?.leadDepartmentId ?? null),
    startDate: field(input, "startDate", date, current?.startDate ?? null),
    endDate: field(input, "endDate", date, current?.endDate ?? null),
    members: field(input, "members", value => objects(value).flatMap(member => (
      typeof member.userId === "number" ? [{ userId: member.userId, role: role(member.role) }] : []
    )), current?.members ?? []),
  }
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
      completed: project.completed,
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
