import { count, eq, sql } from "drizzle-orm"
import { projectHandlerSchema, todayKey } from "./projects"
import { projectMemberSchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { issueStatusesTable } from "$schemas/IssueStatusesTable"
import { issuesTable } from "$schemas/IssuesTable"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_STATUS_KIND } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import type { SortableField } from "$utils/drizzle/CrudMixin"
import { db } from "$utils/drizzle/transaction"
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

/** The project's issues assigned to each person, by kind, and how many open ones are late. */
const assignedIssues = async(projectId: number) => {
  const rows = await db()
    .select({
      userId: issuesTable.assigneeId,
      kind: issueStatusesTable.kind,
      total: count(),
      late: sql<number>`count(*) filter (where ${issuesTable.due} < ${todayKey()} and ${issueStatusesTable.kind} <> ${ISSUE_STATUS_KIND.DONE})`.mapWith(Number),
    })
    .from(issuesTable)
    .innerJoin(issueStatusesTable, eq(issuesTable.statusId, issueStatusesTable.id))
    .where(eq(issuesTable.projectId, projectId))
    .groupBy(issuesTable.assigneeId, issueStatusesTable.kind)

  const load = new Map<number, { issues: Record<ISSUE_STATUS_KIND, number>, late: number }>()
  for (const { userId, kind, total, late } of rows) {
    if (userId !== null) {
      const entry = load.get(userId) ?? { issues: { OPEN: 0, WAITING: 0, DONE: 0 }, late: 0 }
      entry.issues[kind] = total
      entry.late += late
      load.set(userId, entry)
    }
  }
  return load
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

  const load = await assignedIssues(projectId)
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
      issues: load.get(id)?.issues ?? { OPEN: 0, WAITING: 0, DONE: 0 },
      late: load.get(id)?.late ?? 0,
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
