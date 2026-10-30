import type { AVATAR_COLOR } from "$types/users"
import { PROJECT_USER_ROLE } from "$types/projects"
import service from "$utils/service"

const organizationUsersService = service("organizationUsers")
const projectMembersService = service("projectMembers")

const PERSON_COLUMNS = { id: true, name: true, avatarColor: true } as const

/** The `handler` of routes acting on one project. */
export const projectHandlerSchema = {
  type: "object",
  properties: { targetProjectId: { type: "number" } },
  required: ["targetProjectId"],
  additionalProperties: false,
} as const

export const PROJECT_ROLE_SCHEMA = { type: "string", enum: [PROJECT_USER_ROLE.ADMIN, PROJECT_USER_ROLE.MEMBER] } as const
export const PROJECT_DATE_SCHEMA = { type: ["string", "null"], pattern: "^\\d{4}-\\d{2}-\\d{2}$" } as const

export const PROJECT_MEMBERS_BODY_SCHEMA = {
  type: "array",
  maxItems: 500,
  items: {
    type: "object",
    properties: { userId: { type: "number" }, role: PROJECT_ROLE_SCHEMA },
    required: ["userId", "role"],
    additionalProperties: false,
  },
} as const

export type ProjectMemberInput = { userId: number, role: PROJECT_USER_ROLE }

/** What a listed project points to, resolved in the same query. */
export const PROJECT_WITH = {
  leadDepartment: { columns: { id: true, name: true } },
  creator: { columns: PERSON_COLUMNS },
  members: {
    columns: { role: true },
    orderBy: { id: "asc" },
    with: { organizationUser: { columns: {}, with: { user: { columns: PERSON_COLUMNS } } } },
  },
} as const

type ProjectRow = {
  leadDepartmentId: number
  creatorId: number | null
  members: { role: PROJECT_USER_ROLE, organizationUser: { user: { id: number, name: string, avatarColor: AVATAR_COLOR } | null } }[]
}

/** A row with its relations as `projectSummarySchema` shows it, for `userId`. */
export const toProjectSummary = <T extends ProjectRow>({ leadDepartmentId: _lead, creatorId: _creator, members, ...project }: T, userId: number) => {
  const people = members.flatMap(({ role, organizationUser: { user } }) => (user ? [{ ...user, role }] : []))
  return { ...project, members: people, myRole: people.find(person => person.id === userId)?.role ?? null }
}

/** The organization memberships of `userIds`, or `null` if any of them isn't an unblocked member. */
export const findMemberships = async(organizationId: number, userIds: number[]) => {
  const unique = [...new Set(userIds)]
  if (unique.length === 0) {
    return new Map<number, number>()
  }
  const memberships = await organizationUsersService.list({
    where: { organizationId, userId: { in: unique }, blocked: false },
    columns: { id: true, userId: true },
  })
  return memberships.length === unique.length
    ? new Map(memberships.map(({ id, userId }) => [userId, id]))
    : null
}

/** How many admins the project has, leaving out `exceptId`'s row when given. */
export const countProjectAdmins = (projectId: number, exceptId?: number) =>
  projectMembersService.count({
    where: { projectId, role: PROJECT_USER_ROLE.ADMIN, ...(exceptId && { id: { ne: exceptId } }) },
  })

export const projectAdminError = "A project needs at least one admin"
export const projectMemberError = "Everyone added must be an active member of the organization"
export const projectDatesError = "The end can't be before the start"

/** Whether a project's dates are in order; a project with no start begins the day it's created. */
export const datesInOrder = (startDate?: string | null, endDate?: string | null) =>
  !startDate || !endDate || startDate <= endDate

/** The project's membership row of `userId`. */
export const findProjectMember = async(projectId: number, userId: number) => {
  const [member] = await projectMembersService.list({ where: { projectId, organizationUser: { userId } }, limit: 1 })
  return member
}
