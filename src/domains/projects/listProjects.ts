import { PROJECT_WITH, toProjectSummaries } from "./projects"
import { projectSummarySchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"
import { PROJECT_STATUS } from "$types/projects"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import { buildFilters, filtersBodySchema, idField, textField, type FilterField, type StructuredFilter } from "$utils/drizzle/filters"
import service from "$utils/service"

const projectsService = service("projects")

const PROJECT_FILTER_FIELDS: Record<string, FilterField> = {
  name: textField("name"),
  leadDepartment: idField("leadDepartmentId"),
}

const organizationHandlerSchema = {
  type: "object",
  properties: { targetOrganizationId: { type: "number" } },
  required: ["targetOrganizationId"],
} as const

const LIST_BODY_SCHEMA = {
  type: "object",
  properties: {
    handler: organizationHandlerSchema,
    page: { type: "number" },
    nItems: { type: "number" },
    filters: filtersBodySchema(["name", "leadDepartment"]),
  },
  required: ["handler"],
} as const

const LIST_RESPONSE_SCHEMA = {
  200: {
    type: "object",
    properties: {
      items: { type: "array", items: projectSummarySchema },
      pagination: {
        type: "object",
        properties: {
          page: { type: "number" },
          totalPages: { type: "number" },
          totalItems: { type: "number" },
          nItems: { type: "number" },
        },
        required: ["page", "totalPages", "totalItems", "nItems"],
      },
    },
    required: ["items", "pagination"],
  },
  400: messageSchema,
} as const

type ProjectWhere = NonNullable<Parameters<typeof projectsService.paginatedList>[0]["where"]>

type ListProjectsInput = {
  organizationId: number
  userId: number
  page?: number
  nItems?: number
  filters?: StructuredFilter[]
}

// the organization's listing: the archived projects (to restore or delete), or the others
const ORGANIZATION_LIST_BODY_SCHEMA = {
  ...LIST_BODY_SCHEMA,
  properties: { ...LIST_BODY_SCHEMA.properties, archived: { type: "boolean" } },
} as const

const listProjects = async(where: ProjectWhere, { userId, page, nItems, filters = [] }: ListProjectsInput) => {
  const conditions = buildFilters(filters, PROJECT_FILTER_FIELDS)
  if (!conditions) {
    return fail(400, "A filter doesn't fit its field")
  }
  const { items, pagination } = await projectsService.paginatedList(
    { where: { ...where, AND: conditions } as ProjectWhere, page, nItems, orderBy: ["name", "id"] },
    { with: PROJECT_WITH },
  )
  return ok({ items: await toProjectSummaries(items, userId), pagination })
}

/**
 * A page of the organization's projects: the archived ones with `archived`, the others without, both when
 * it's left out; shared by the route and the MCP tool.
 */
export const listOrganizationProjects = ({ archived, ...input }: ListProjectsInput & { archived?: boolean }) =>
  listProjects({
    organizationId: input.organizationId,
    ...archived !== undefined && { status: archived ? PROJECT_STATUS.ARCHIVED : { ne: PROJECT_STATUS.ARCHIVED } },
  }, input)

/** A page of the projects `userId` is in, without archived ones; shared by the route and the MCP tool. */
export const listMyProjects = (input: ListProjectsInput) =>
  listProjects(
    {
      organizationId: input.organizationId,
      status: { ne: PROJECT_STATUS.ARCHIVED },
      members: { organizationUser: { userId: input.userId, blocked: false } },
    },
    input,
  )

/**
 * A page of the projects `userId` sees, without archived ones: those they're in, plus those they
 * supervise (all of them for org admins, those led by a department they administer); shared by the
 * route and the MCP tool.
 */
export const listVisibleProjects = (input: ListProjectsInput) => {
  const me = { userId: input.userId, blocked: false }
  return listProjects(
    {
      organizationId: input.organizationId,
      status: { ne: PROJECT_STATUS.ARCHIVED },
      OR: [
        { members: { organizationUser: me } },
        { leadDepartment: { departmentUsers: { role: DEPARTMENT_USER_ROLE.ADMIN, organizationUser: me } } },
        { leadDepartment: { organization: { organizationUsers: { ...me, role: ORGANIZATION_USER_ROLE.ADMIN } } } },
      ],
    },
    input,
  )
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list-by-organization",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["projects"],
      operationId: "listOrganizationProjects",
      summary: "List an organization's projects (archived: true the archived ones, false the others)",
      body: ORGANIZATION_LIST_BODY_SCHEMA,
      response: LIST_RESPONSE_SCHEMA,
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      const result = await listOrganizationProjects({ organizationId: handler.targetOrganizationId, userId: req.user?.id ?? 0, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })

  server.route({
    method: "POST",
    url: "/list-mine",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER) },
    schema: {
      tags: ["projects"],
      operationId: "listMyProjects",
      summary: "List the projects I'm in, in an organization",
      body: LIST_BODY_SCHEMA,
      response: LIST_RESPONSE_SCHEMA,
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      const result = await listMyProjects({ organizationId: handler.targetOrganizationId, userId: req.user?.id ?? 0, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })

  server.route({
    method: "POST",
    url: "/list-visible",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER) },
    schema: {
      tags: ["projects"],
      operationId: "listVisibleProjects",
      summary: "List the projects I'm in or supervise, in an organization",
      body: LIST_BODY_SCHEMA,
      response: LIST_RESPONSE_SCHEMA,
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      const result = await listVisibleProjects({ organizationId: handler.targetOrganizationId, userId: req.user?.id ?? 0, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
