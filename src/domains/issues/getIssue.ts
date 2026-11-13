import { slaDetailOf } from "./sla"
import { issueDetailSchema } from "./schema"
import { ISSUE_WITH, issueHandlerSchema, toListItem } from "./issues"
import { CHECKLIST_ITEM_QUERY } from "./checklist"
import { issueFields } from "./fields"
import { listSharedWith } from "./shares"
import { MESSAGE_WITH } from "./conversation"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_EVENT_KIND, type IssueEventPayloads } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { getProjectRoles, hasDepartmentAccess, requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const issuesService = service("issues")
const issueStatusesService = service("issueStatuses")
const usersService = service("users")
const customFieldsService = service("customFields")
const departmentsService = service("departments")
const projectsService = service("projects")
const projectMembersService = service("projectMembers")
const issueSourcesService = service("issueSources")

const PERSON_COLUMNS = { id: true, name: true, avatarColor: true } as const

/** Whether someone with a shared issue sees which project it's in: a setting of the project. */
const showsProjectName = async(projectId: number | null) =>
  projectId !== null && (await projectsService.get(projectId))?.showProjectName === true

/** The statuses and people the events point to by id, so the log shows their current names. */
const eventRefs = async(events: { kind: ISSUE_EVENT_KIND, payload: unknown }[]) => {
  const statusIds = new Set<number>()
  const userIds = new Set<number>()
  const fieldIds = new Set<number>()
  const departmentIds = new Set<number>()
  const projectIds = new Set<number>()
  for (const { kind, payload } of events) {
    if (kind === ISSUE_EVENT_KIND.STATUS_CHANGED) {
      const { fromStatusId, toStatusId } = payload as IssueEventPayloads[ISSUE_EVENT_KIND.STATUS_CHANGED]
      statusIds.add(fromStatusId).add(toStatusId)
    }
    if (kind === ISSUE_EVENT_KIND.ASSIGNEE_CHANGED) {
      const { fromUserId, toUserId } = payload as IssueEventPayloads[ISSUE_EVENT_KIND.ASSIGNEE_CHANGED]
      for (const id of [fromUserId, toUserId]) {
        if (id !== null) {
          userIds.add(id)
        }
      }
    }
    if (kind === ISSUE_EVENT_KIND.CHECKLIST_ITEM_UPDATED) {
      const { assigneeId } = (payload as IssueEventPayloads[ISSUE_EVENT_KIND.CHECKLIST_ITEM_UPDATED]).changes
      if (assigneeId) {
        userIds.add(assigneeId)
      }
    }
    if (kind === ISSUE_EVENT_KIND.SHARED || kind === ISSUE_EVENT_KIND.UNSHARED) {
      userIds.add((payload as IssueEventPayloads[ISSUE_EVENT_KIND.SHARED]).userId)
    }
    if (kind === ISSUE_EVENT_KIND.DEPARTMENT_CHANGED) {
      const { fromDepartmentId, toDepartmentId } = payload as IssueEventPayloads[ISSUE_EVENT_KIND.DEPARTMENT_CHANGED]
      departmentIds.add(fromDepartmentId).add(toDepartmentId)
    }
    if (kind === ISSUE_EVENT_KIND.PROJECT_CHANGED) {
      const { fromProjectId, toProjectId } = payload as IssueEventPayloads[ISSUE_EVENT_KIND.PROJECT_CHANGED]
      for (const id of [fromProjectId, toProjectId]) {
        if (id !== null) {
          projectIds.add(id)
        }
      }
    }
    if (kind === ISSUE_EVENT_KIND.FIELD_VALUE_CHANGED) {
      fieldIds.add((payload as IssueEventPayloads[ISSUE_EVENT_KIND.FIELD_VALUE_CHANGED]).fieldId)
    }
  }

  const [statuses, people, fields, departments, projects] = await Promise.all([
    statusIds.size > 0
      ? issueStatusesService.list({ where: { id: { in: [...statusIds] } }, columns: { id: true, name: true, kind: true } })
      : [],
    userIds.size > 0
      ? usersService.list({ where: { id: { in: [...userIds] } }, columns: PERSON_COLUMNS })
      : [],
    fieldIds.size > 0
      ? customFieldsService.list({
        where: { id: { in: [...fieldIds] } },
        columns: { id: true, name: true },
        with: { options: { columns: { id: true, name: true, archived: true } } },
      })
      : [],
    departmentIds.size > 0
      ? departmentsService.list({ where: { id: { in: [...departmentIds] } }, columns: { id: true, name: true } })
      : [],
    projectIds.size > 0
      ? projectsService.list({ where: { id: { in: [...projectIds] } }, columns: { id: true, name: true } })
      : [],
  ])
  return { statuses, people, fields, departments, projects }
}

/** How many people are in the issue's project, and how many of those are outside its department. */
const projectAudience = async(projectId: number | null, departmentId: number) => {
  if (projectId === null) {
    return { projectMembers: 0, projectMembersOutside: 0 }
  }
  const members = await projectMembersService.list({
    where: { projectId, organizationUser: { blocked: false } },
    columns: {},
    with: { organizationUser: { columns: {}, with: { departmentUsers: { where: { departmentId }, columns: { id: true } } } } },
  })
  return {
    projectMembers: members.length,
    projectMembersOutside: members.filter(({ organizationUser }) => organizationUser.departmentUsers.length === 0).length,
  }
}

/** An issue with its description and activity log, oldest first; shared by the route and the MCP tool. */
export const getIssue = async({ departmentId, issueId, userId }: { departmentId: number, issueId: number, userId: number }) => {
  const [issue] = await issuesService.list({
    where: { id: issueId, departmentId },
    limit: 1,
    with: {
      ...ISSUE_WITH,
      creator: { columns: PERSON_COLUMNS },
      events: {
        columns: { id: true, kind: true, payload: true, sourceId: true, origin: true, creationTimestamp: true },
        with: { actor: { columns: PERSON_COLUMNS } },
        orderBy: { creationTimestamp: "asc", id: "asc" },
      },
      messages: {
        columns: { id: true, body: true, internal: true, sourceId: true, origin: true, creationTimestamp: true },
        with: MESSAGE_WITH,
        orderBy: { creationTimestamp: "asc", id: "asc" },
      },
      checklistItems: { ...CHECKLIST_ITEM_QUERY, orderBy: { creationTimestamp: "asc", id: "asc" } },
    },
  })
  if (!issue) {
    return fail(404, `Issue ${issueId} not found`)
  }

  const sharedWithPeople = await listSharedWith(issueId)
  const access = await hasDepartmentAccess(userId, departmentId)
    ? "DEPARTMENT" as const
    : issue.projectId && (await getProjectRoles(userId, issue.projectId)).length > 0 ? "PROJECT" as const : "SHARED" as const
  const project = access === "SHARED" && !(await showsProjectName(issue.projectId)) ? null : issue.project

  return ok({
    ...toListItem(
      issue,
      { done: issue.checklistItems.filter(item => item.doneAt !== null).length, total: issue.checklistItems.length },
      sharedWithPeople.length,
    ),
    access,
    project,
    ...await projectAudience(issue.projectId, departmentId),
    sharedWithPeople,
    sourceFiles: (await issueSourcesService.list({ where: { issueId }, columns: { id: true }, with: { attachment: { columns: { fileName: true } } } }))
      .map(({ id, attachment }) => ({ id, fileName: attachment.fileName })),
    description: issue.description,
    creator: issue.creator,
    events: issue.events,
    messages: issue.messages,
    checklistItems: issue.checklistItems,
    fields: await issueFields(issue.id, issue.typeId),
    refs: await eventRefs(issue.events),
    slaDetail: slaDetailOf(issue),
  })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/get",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.ISSUE_SHARED, USER_ROLE.PROJECT_ISSUE) },
    schema: {
      tags: ["issues"],
      operationId: "getIssue",
      summary: "Get an issue with its description, activity log and messages",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
        },
        required: ["handler", "issueId"],
      },
      response: {
        200: issueDetailSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(req.body.handler)
      if (!departmentId) {
        return reply.status(404).send({ message: `Issue ${req.body.issueId} not found` })
      }
      const result = await getIssue({ departmentId, issueId: req.body.issueId, userId: req.user?.id ?? 0 })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
