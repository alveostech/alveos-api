import { projectHandlerSchema, projectStats, todayKey } from "./projects"
import { projectAudienceSchema, projectDepartmentSchema, projectOverviewSchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import { ISSUE_EVENT_KIND, ISSUE_STATUS_KIND, type IssueEventPayloads } from "$types/issues"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const projectsService = service("projects")
const departmentsService = service("departments")
const issuesService = service("issues")
const issueEventsService = service("issueEvents")
const issueMentionsService = service("issueMentions")
const issueChecklistItemsService = service("issueChecklistItems")
const issueStatusesService = service("issueStatuses")
const organizationUsersService = service("organizationUsers")

const PERSON_COLUMNS = { id: true, name: true, avatarColor: true } as const
const DEPARTMENT_COLUMNS = { columns: { id: true, name: true } } as const

// How much of each list the Overview loads.
const OVERDUE_LIMIT = 20
const ACTIVITY_LIMIT = 30
const ATTENTION_LIMIT = 5

const NOT_DONE = { status: { kind: { ne: ISSUE_STATUS_KIND.DONE } } }

type Named = { id: number, name: string }

/** Each distinct entry once, by name. */
const distinctByName = (entries: Named[]) =>
  [...new Map(entries.map(entry => [entry.id, entry])).values()].sort((a, b) => a.name.localeCompare(b.name))

/**
 * The project's departments, lead first, each with its statuses in board order and the types and
 * assignees its project issues use (members outside a department can't list the department's own);
 * shared by the route and the MCP tool.
 */
export const listProjectDepartments = async({ projectId }: { projectId: number }) => {
  const project = await projectsService.get(projectId)
  if (!project) {
    return fail(404, `Project ${projectId} not found`)
  }
  const lead = await departmentsService.getOrFail(project.leadDepartmentId)
  const others = [...(await projectStats([projectId])).get(projectId)?.byDepartment.values() ?? []]
    .map(({ department }) => department)
    .filter(({ id }) => id !== lead.id)
  const departments = [{ id: lead.id, name: lead.name }, ...others]
  const [statuses, issues] = await Promise.all([
    issueStatusesService.list({
      where: { departmentId: { in: departments.map(({ id }) => id) } },
      columns: { id: true, name: true, kind: true, departmentId: true },
    }),
    issuesService.list({
      where: { projectId },
      columns: { departmentId: true },
      with: { type: { columns: { id: true, name: true } }, assignee: { columns: { id: true, name: true } } },
    }),
  ])
  return ok(departments.map(department => {
    const inDepartment = issues.filter(({ departmentId }) => departmentId === department.id)
    return {
      department,
      statuses: statuses
        .filter(({ departmentId }) => departmentId === department.id)
        .map(({ id, name, kind }) => ({ id, name, kind })),
      issueTypes: distinctByName(inDepartment.map(({ type }) => type)),
      assignees: distinctByName(inDepartment.flatMap(({ assignee }) => (assignee ? [assignee] : []))),
    }
  }))
}

/** The Overview tab of a project, for `userId`; shared by the route and the MCP tool. */
export const getProjectOverview = async({ projectId, userId }: { projectId: number, userId: number }) => {
  const today = todayKey()
  const inProject = { projectId }
  const late = { ...inProject, ...NOT_DONE, due: { lt: today } }
  const lateItems = { doneAt: { isNull: true as const }, due: { lt: today }, issue: { ...inProject, ...NOT_DONE } }

  const [stats, lateIssues, overdueItems, events, myLate, myItems, mentions, assignments] = await Promise.all([
    projectStats([projectId]),
    issuesService.list({
      where: late,
      columns: { id: true, title: true, priority: true, due: true },
      with: { department: DEPARTMENT_COLUMNS },
      orderBy: { due: "asc", id: "asc" },
      limit: OVERDUE_LIMIT,
    }),
    issueChecklistItemsService.list({
      where: lateItems,
      columns: { id: true, text: true, due: true, issueId: true },
      with: { issue: { columns: {}, with: { department: DEPARTMENT_COLUMNS } } },
      orderBy: { due: "asc", id: "asc" },
      limit: OVERDUE_LIMIT,
    }),
    issueEventsService.list({
      where: { kind: { in: [ISSUE_EVENT_KIND.STATUS_CHANGED, ISSUE_EVENT_KIND.PROJECT_CHANGED] }, issue: inProject },
      columns: { id: true, kind: true, payload: true, creationTimestamp: true },
      with: { actor: { columns: PERSON_COLUMNS }, issue: { columns: { title: true } } },
      orderBy: { creationTimestamp: "desc", id: "desc" },
      limit: ACTIVITY_LIMIT,
    }),
    issuesService.list({
      where: { ...late, assigneeId: userId },
      columns: { id: true, title: true, due: true },
      with: { department: DEPARTMENT_COLUMNS },
      orderBy: { due: "asc", id: "asc" },
    }),
    issueChecklistItemsService.list({
      where: { assigneeId: userId, doneAt: { isNull: true as const }, issue: { ...inProject, ...NOT_DONE } },
      columns: { id: true, text: true, due: true, issueId: true },
      with: { issue: { columns: {}, with: { department: DEPARTMENT_COLUMNS } } },
      orderBy: { due: "asc", id: "asc" },
    }),
    issueMentionsService.list({
      where: { userId, readTimestamp: { isNull: true as const }, issue: inProject },
      columns: { id: true, issueId: true, creationTimestamp: true },
      with: {
        issue: { columns: { title: true }, with: { department: DEPARTMENT_COLUMNS } },
        message: { columns: {}, with: { author: { columns: { name: true } } } },
      },
      orderBy: { creationTimestamp: "desc", id: "desc" },
    }),
    issuesService.list({
      where: { ...inProject, ...NOT_DONE, assigneeId: userId },
      columns: { id: true, title: true, due: true },
      with: {
        department: DEPARTMENT_COLUMNS,
        events: {
          where: { kind: ISSUE_EVENT_KIND.ASSIGNEE_CHANGED },
          columns: { creationTimestamp: true },
          with: { actor: { columns: { name: true } } },
          orderBy: { creationTimestamp: "desc", id: "desc" },
          limit: 1,
        },
      },
    }),
  ])

  const statusIds = events.flatMap(({ kind, payload }) =>
    (kind === ISSUE_EVENT_KIND.STATUS_CHANGED ? [(payload as IssueEventPayloads[ISSUE_EVENT_KIND.STATUS_CHANGED]).toStatusId] : []))
  const statuses = statusIds.length > 0
    ? await issueStatusesService.list({ where: { id: { in: statusIds } }, columns: { id: true, name: true } })
    : []

  const overdue = [
    ...lateIssues.map(({ id, title, priority, due, department }) => ({
      kind: "ISSUE" as const, id, issueId: id, title, priority, department, due: due ?? today,
    })),
    ...overdueItems.map(({ id, text, due, issueId, issue }) => ({
      kind: "CHECKLIST" as const, id, issueId, title: text, priority: null, department: issue.department, due: due ?? today,
    })),
  ].sort((a, b) => a.due.localeCompare(b.due)).slice(0, OVERDUE_LIMIT)

  const statusName = (toStatusId: number) => statuses.find(status => status.id === toStatusId)?.name ?? ""
  const activity = events.flatMap(({ id, kind, payload, creationTimestamp, actor, issue }) => {
    const common = { id, actor: actor?.name ?? "", at: creationTimestamp.toISOString(), issueTitle: issue?.title ?? "" }
    if (kind === ISSUE_EVENT_KIND.STATUS_CHANGED) {
      const { toStatusId } = payload as IssueEventPayloads[ISSUE_EVENT_KIND.STATUS_CHANGED]
      return [{ ...common, kind: "STATUS_CHANGED" as "STATUS_CHANGED" | "MOVED_INTO_PROJECT", status: statusName(toStatusId) as string | null }]
    }
    const { toProjectId } = payload as IssueEventPayloads[ISSUE_EVENT_KIND.PROJECT_CHANGED]
    return toProjectId === projectId
      ? [{ ...common, kind: "MOVED_INTO_PROJECT" as "STATUS_CHANGED" | "MOVED_INTO_PROJECT", status: null as string | null }]
      : []
  })

  const lateIds = new Set(myLate.map(({ id }) => id))
  const attention = [
    ...myLate.map(({ id, title, due, department }) => ({
      id: `overdue-${id}`, kind: "OVERDUE" as const, issueId: id, title, department, actor: null, at: null, due,
    })),
    ...mentions.map(({ id, issueId, creationTimestamp, issue, message }) => ({
      id: `mention-${id}`,
      kind: "MENTION" as const,
      issueId,
      title: issue.title,
      department: issue.department,
      actor: message.author?.name ?? "",
      at: creationTimestamp.toISOString(),
      due: null,
    })),
    ...assignments.filter(({ id }) => !lateIds.has(id)).map(({ id, title, due, department, events: assigned }) => ({
      id: `assigned-${id}`,
      kind: "ASSIGNED" as const,
      issueId: id,
      title,
      department,
      actor: assigned[0]?.actor?.name ?? "",
      at: assigned[0]?.creationTimestamp.toISOString() ?? null,
      due,
    })),
    ...myItems.map(({ id, text, due, issueId, issue }) => ({
      id: `checklist-${id}`, kind: "CHECKLIST" as const, issueId, title: text, department: issue.department, actor: null, at: null, due,
    })),
  ]

  return {
    progress: [...stats.get(projectId)?.byDepartment.values() ?? []],
    overdue,
    activity,
    attention: attention.slice(0, ATTENTION_LIMIT),
    moreAttention: Math.max(0, attention.length - ATTENTION_LIMIT),
  }
}

/** Who sees a project through their role, and who in each department doesn't see it; shared by the route and the MCP tool. */
export const getProjectAudience = async({ projectId }: { projectId: number }) => {
  const project = await projectsService.get(projectId)
  if (!project) {
    return fail(404, `Project ${projectId} not found`)
  }
  const memberships = await organizationUsersService.list({
    where: { organizationId: project.organizationId, blocked: false },
    columns: { role: true },
    with: {
      user: { columns: PERSON_COLUMNS },
      projectMembers: { where: { projectId }, columns: { id: true } },
      departmentUsers: { columns: { role: true }, with: { department: { columns: { id: true, name: true } } } },
    },
  })
  const people = memberships.flatMap(({ user, ...membership }) => (user ? [{ ...membership, user }] : []))
  const orgAdmins = people.filter(({ role }) => role === ORGANIZATION_USER_ROLE.ADMIN)
  const leadAdmins = people.filter(({ departmentUsers }) =>
    departmentUsers.some(({ role, department }) => role === DEPARTMENT_USER_ROLE.ADMIN && department?.id === project.leadDepartmentId))

  const hidden = new Map<number, { department: { id: number, name: string }, hidden: number, total: number }>()
  for (const { role, projectMembers, departmentUsers, user } of people) {
    const sees = projectMembers.length > 0 || role === ORGANIZATION_USER_ROLE.ADMIN || leadAdmins.some(admin => admin.user.id === user.id)
    for (const { department } of departmentUsers) {
      if (department) {
        const entry = hidden.get(department.id) ?? { department, hidden: 0, total: 0 }
        entry.total += 1
        entry.hidden += sees ? 0 : 1
        hidden.set(department.id, entry)
      }
    }
  }

  return ok({
    orgAdmins: orgAdmins.map(({ user }) => user),
    leadAdmins: leadAdmins.map(({ user }) => user),
    hidden: [...hidden.values()],
  })
}

const BODY = {
  type: "object",
  properties: { handler: projectHandlerSchema },
  required: ["handler"],
} as const

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/departments/list",
    config: { security: requireRole(USER_ROLE.PROJECT_MEMBER) },
    schema: {
      tags: ["projects"],
      operationId: "listProjectDepartments",
      summary: "List a project's departments with their statuses",
      body: BODY,
      response: {
        200: { type: "array", items: projectDepartmentSchema },
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await listProjectDepartments({ projectId: req.body.handler.targetProjectId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })

  server.route({
    method: "POST",
    url: "/overview",
    config: { security: requireRole(USER_ROLE.PROJECT_MEMBER) },
    schema: {
      tags: ["projects"],
      operationId: "getProjectOverview",
      summary: "Get what a project's Overview tab shows",
      body: BODY,
      response: { 200: projectOverviewSchema },
    },
    handler: async(req, reply) => reply.send(await getProjectOverview({ projectId: req.body.handler.targetProjectId, userId: req.user?.id ?? 0 })),
  })

  server.route({
    method: "POST",
    url: "/audience",
    config: { security: requireRole(USER_ROLE.PROJECT_MEMBER) },
    schema: {
      tags: ["projects"],
      operationId: "getProjectAudience",
      summary: "Get who sees a project through their role, and who doesn't see it",
      body: BODY,
      response: {
        200: projectAudienceSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await getProjectAudience({ projectId: req.body.handler.targetProjectId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
