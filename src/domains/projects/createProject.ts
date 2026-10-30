import { PROJECT_DATE_SCHEMA, PROJECT_MEMBERS_BODY_SCHEMA, PROJECT_WITH, datesInOrder, findMemberships, projectAdminError, projectDatesError, projectMemberError, toProjectSummaries, type ProjectMemberInput } from "./projects"
import { projectSummarySchema } from "./schema"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import { PROJECT_USER_ROLE } from "$types/projects"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"

const departmentsService = service("departments")
const departmentUsersService = service("departmentUsers")
const projectsService = service("projects")
const projectMembersService = service("projectMembers")

/**
 * Creates a project led by `leadDepartmentId`, with its members. The lead department's admins are
 * always admins of it, and it needs at least one admin. Shared by the route and the MCP tool.
 */
export const createProject = async({ leadDepartmentId, userId, name: rawName, description = "", startDate = null, endDate = null, members }: {
  leadDepartmentId: number
  userId: number
  name: string
  description?: string
  startDate?: string | null
  endDate?: string | null
  members: ProjectMemberInput[]
}) => {
  if (!datesInOrder(startDate, endDate)) {
    return fail(400, projectDatesError)
  }
  const department = await departmentsService.get(leadDepartmentId)
  if (!department) {
    return fail(404, `Department ${leadDepartmentId} not found`)
  }

  const leadAdmins = await departmentUsersService.list({
    where: { departmentId: leadDepartmentId, role: DEPARTMENT_USER_ROLE.ADMIN, organizationUser: { blocked: false } },
    columns: {},
    with: { organizationUser: { columns: { userId: true } } },
  })
  const roles = new Map(members.map(({ userId: memberId, role }) => [memberId, role]))
  for (const { organizationUser } of leadAdmins) {
    if (organizationUser) {
      roles.set(organizationUser.userId, PROJECT_USER_ROLE.ADMIN)
    }
  }
  if (![...roles.values()].includes(PROJECT_USER_ROLE.ADMIN)) {
    return fail(400, projectAdminError)
  }
  const memberships = await findMemberships(department.organizationId, [...roles.keys()])
  if (!memberships) {
    return fail(400, projectMemberError)
  }

  const { id } = await transaction(async() => {
    const project = await projectsService.insert({
      organizationId: department.organizationId,
      leadDepartmentId,
      creatorId: userId,
      name: rawName.trim(),
      description,
      startDate,
      endDate,
    })
    await projectMembersService.insert([...roles].map(([memberId, role]) => ({
      projectId: project.id,
      organizationUserId: memberships.get(memberId) ?? 0,
      role,
    })))
    return project
  })

  const [project] = await projectsService.list({ where: { id }, with: PROJECT_WITH, limit: 1 })
  if (!project) {
    return fail(404, `Project ${id} not found`)
  }
  const [summary] = await toProjectSummaries([project], userId)
  return summary ? ok(summary) : fail(404, `Project ${id} not found`)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/create",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["projects"],
      operationId: "createProject",
      summary: "Create a project led by a department, with its members",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          // at least one non-whitespace character
          name: { type: "string", maxLength: 255, pattern: "\\S" },
          description: { type: "string", maxLength: 5000 },
          startDate: PROJECT_DATE_SCHEMA,
          endDate: PROJECT_DATE_SCHEMA,
          members: PROJECT_MEMBERS_BODY_SCHEMA,
        },
        required: ["handler", "name", "members"],
      },
      response: {
        200: projectSummarySchema,
        400: messageSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      const result = await createProject({ leadDepartmentId: handler.targetDepartmentId, userId: req.user?.id ?? 0, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
