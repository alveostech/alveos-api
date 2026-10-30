import {
  PROJECT_MEMBERS_BODY_SCHEMA,
  PROJECT_ROLE_SCHEMA,
  canManageMembers,
  countProjectAdmins,
  findMemberships,
  findProjectMember,
  projectAdminError,
  projectHandlerSchema,
  projectManagerError,
  projectMemberError,
  type ProjectMemberInput,
} from "./projects"
import { getProject } from "./getProject"
import { projectSummarySchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { PROJECT_USER_ROLE } from "$types/projects"
import { USER_ROLE } from "$types/roles"
import { fail } from "$utils/actionResult"
import { getProjectRoles, requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const projectsService = service("projects")
const projectMembersService = service("projectMembers")

/** Adds people to a project; someone already in it keeps their role. Shared by the route and the MCP tool. */
export const addProjectMembers = async({ projectId, userId, members }: { projectId: number, userId: number, members: ProjectMemberInput[] }) => {
  const project = await projectsService.get(projectId)
  if (!project) {
    return fail(404, `Project ${projectId} not found`)
  }
  if (!(await canManageMembers(userId, project))) {
    return fail(403, projectManagerError)
  }
  const isAdmin = (await getProjectRoles(userId, projectId)).includes(USER_ROLE.PROJECT_ADMIN)
  if (!isAdmin && members.some(({ role }) => role === PROJECT_USER_ROLE.ADMIN)) {
    return fail(403, projectManagerError)
  }
  const memberships = await findMemberships(project.organizationId, members.map(member => member.userId))
  if (!memberships) {
    return fail(400, projectMemberError)
  }
  const existing = new Set((await projectMembersService.list({ where: { projectId } })).map(member => member.organizationUserId))
  const added = [...new Map(members.map(member => [member.userId, member])).values()].flatMap(({ userId: memberId, role }) => {
    const organizationUserId = memberships.get(memberId)
    return organizationUserId && !existing.has(organizationUserId) ? [{ projectId, organizationUserId, role }] : []
  })
  if (added.length > 0) {
    await projectMembersService.insert(added)
  }
  return getProject({ projectId, userId })
}

/** Changes a member's role, keeping at least one admin; shared by the route and the MCP tool. */
export const updateProjectMember = async({ projectId, userId, memberId, role }: {
  projectId: number
  userId: number
  memberId: number
  role: PROJECT_USER_ROLE
}) => {
  const member = await findProjectMember(projectId, memberId)
  if (!member) {
    return fail(404, `User ${memberId} isn't in project ${projectId}`)
  }
  if (role !== PROJECT_USER_ROLE.ADMIN && await countProjectAdmins(projectId, member.id) === 0) {
    return fail(409, projectAdminError)
  }
  await projectMembersService.update(member.id, { role })
  return getProject({ projectId, userId })
}

/** Takes someone out of a project, keeping at least one admin; shared by the route and the MCP tool. */
export const removeProjectMember = async({ projectId, userId, memberId }: { projectId: number, userId: number, memberId: number }) => {
  const project = await projectsService.get(projectId)
  if (!project) {
    return fail(404, `Project ${projectId} not found`)
  }
  if (!(await canManageMembers(userId, project))) {
    return fail(403, projectManagerError)
  }
  const member = await findProjectMember(projectId, memberId)
  if (!member) {
    return fail(404, `User ${memberId} isn't in project ${projectId}`)
  }
  if (await countProjectAdmins(projectId, member.id) === 0) {
    return fail(409, projectAdminError)
  }
  await projectMembersService.delete(member.id)
  return getProject({ projectId, userId })
}

const RESPONSE = {
  200: projectSummarySchema,
  400: messageSchema,
  403: messageSchema,
  404: messageSchema,
  409: messageSchema,
} as const

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/members/add",
    config: { security: requireRole(USER_ROLE.PROJECT_MEMBER) },
    schema: {
      tags: ["projects"],
      operationId: "addProjectMembers",
      summary: "Add people to a project",
      body: {
        type: "object",
        properties: { handler: projectHandlerSchema, members: PROJECT_MEMBERS_BODY_SCHEMA },
        required: ["handler", "members"],
      },
      response: RESPONSE,
    },
    handler: async(req, reply) => {
      const result = await addProjectMembers({ projectId: req.body.handler.targetProjectId, userId: req.user?.id ?? 0, members: req.body.members })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })

  server.route({
    method: "POST",
    url: "/members/update",
    config: { security: requireRole(USER_ROLE.PROJECT_ADMIN) },
    schema: {
      tags: ["projects"],
      operationId: "updateProjectMember",
      summary: "Change a project member's role",
      body: {
        type: "object",
        properties: { handler: projectHandlerSchema, userId: { type: "number" }, role: PROJECT_ROLE_SCHEMA },
        required: ["handler", "userId", "role"],
      },
      response: RESPONSE,
    },
    handler: async(req, reply) => {
      const { handler, userId: memberId, role } = req.body
      const result = await updateProjectMember({ projectId: handler.targetProjectId, userId: req.user?.id ?? 0, memberId, role })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })

  server.route({
    method: "POST",
    url: "/members/remove",
    config: { security: requireRole(USER_ROLE.PROJECT_MEMBER) },
    schema: {
      tags: ["projects"],
      operationId: "removeProjectMember",
      summary: "Take someone out of a project",
      body: {
        type: "object",
        properties: { handler: projectHandlerSchema, userId: { type: "number" } },
        required: ["handler", "userId"],
      },
      response: RESPONSE,
    },
    handler: async(req, reply) => {
      const { handler, userId: memberId } = req.body
      const result = await removeProjectMember({ projectId: handler.targetProjectId, userId: req.user?.id ?? 0, memberId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
