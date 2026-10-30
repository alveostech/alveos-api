import { projectHandlerSchema } from "./projects"
import { projectMemberSchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import type { SortableField } from "$utils/drizzle/CrudMixin"
import { buildFilters, filtersBodySchema, textField, type FilterField, type StructuredFilter } from "$utils/drizzle/filters"
import service from "$utils/service"

const usersService = service("users")

const SORTABLE_FIELDS = ["name", "email"] as const
type ProjectMembersSorter = SortableField<"usersTable">
export const SORTER_ENUM = SORTABLE_FIELDS.flatMap(field => [field, `-${field}`]) as ProjectMembersSorter[]

const nameField = textField("name")
const emailField = textField("email")

const PROJECT_MEMBER_FILTER_FIELDS: Record<string, FilterField> = {
  person: filter => {
    const name = nameField(filter)
    const email = emailField(filter)
    return name && email && { OR: [name, email] }
  },
}

type UserWhere = NonNullable<Parameters<typeof usersService.paginatedList>[0]["where"]>

/** A page of a project's members, with their role and departments; shared by the route and the MCP tool. */
export const listProjectMembers = async({ projectId, page, nItems, sorter = "name", filters = [] }: {
  projectId: number
  page?: number
  nItems?: number
  sorter?: ProjectMembersSorter
  filters?: StructuredFilter[]
}) => {
  const conditions = buildFilters(filters, PROJECT_MEMBER_FILTER_FIELDS)
  if (!conditions) {
    return fail(400, "A filter doesn't fit its field")
  }
  const { items, pagination } = await usersService.paginatedList(
    {
      where: { organizationUsers: { projectMembers: { projectId } }, AND: conditions } as UserWhere,
      page,
      nItems,
      orderBy: [sorter, "id"],
    },
    {
      with: {
        organizationUsers: {
          columns: { blocked: true },
          with: {
            projectMembers: { where: { projectId }, columns: { role: true, creationTimestamp: true } },
            departmentUsers: { columns: {}, with: { department: { columns: { id: true, name: true } } } },
          },
        },
      },
    },
  )

  const members = items.flatMap(({ id, name, email, avatarColor, accountCompleted, organizationUsers }) => {
    // the organization membership that holds this project's membership
    const organizationUser = organizationUsers.find(({ projectMembers }) => projectMembers.length > 0)
    const member = organizationUser?.projectMembers[0]
    if (!organizationUser || !member) {
      return []
    }
    return [{
      id,
      name,
      email,
      avatarColor,
      accountCompleted,
      role: member.role,
      joinedAt: member.creationTimestamp,
      blocked: organizationUser.blocked,
      departments: organizationUser.departmentUsers.map(({ department }) => department),
    }]
  })

  return ok({ items: members, pagination })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/members/list",
    config: { security: requireRole(USER_ROLE.PROJECT_MEMBER) },
    schema: {
      tags: ["projects"],
      operationId: "listProjectMembers",
      summary: "List a project's members",
      body: {
        type: "object",
        properties: {
          handler: projectHandlerSchema,
          page: { type: "number" },
          nItems: { type: "number" },
          sorter: { type: "string", enum: SORTER_ENUM },
          filters: filtersBodySchema(["person"]),
        },
        required: ["handler"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            items: { type: "array", items: projectMemberSchema },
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
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      const result = await listProjectMembers({ projectId: handler.targetProjectId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
