import { issueListItemSchema } from "./schema"
import { ISSUE_WITH, checklistCounts, toListItem } from "./issues"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_PRIORITY, ISSUE_STATUS_KIND } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { SortableField } from "$utils/drizzle/CrudMixin"
import { buildFilters, dateField, enumField, filtersBodySchema, idField, tagsField, textField, type FilterField, type StructuredFilter } from "$utils/drizzle/filters"
import service from "$utils/service"

const issuesService = service("issues")

const SORTABLE_FIELDS = ["number", "priority", "due", "openedAt", "updateTimestamp"] as const
type IssuesSorter = SortableField<"issuesTable">
export const SORTER_ENUM = SORTABLE_FIELDS.flatMap(field => [field, `-${field}`]) as IssuesSorter[]

const statusKindField = enumField("kind", Object.values(ISSUE_STATUS_KIND))

/** What an issue listing can be filtered by: the issue's own fields (custom fields come later). */
export const ISSUE_FILTER_FIELDS: Record<string, FilterField> = {
  status: idField("statusId"),
  // one board column per kind across departments, e.g. "open work" in My work
  statusKind: filter => {
    const condition = statusKindField(filter)
    return condition && { status: condition }
  },
  type: idField("typeId"),
  assignee: idField("assigneeId", { nullable: true }),
  priority: enumField("priority", Object.values(ISSUE_PRIORITY)),
  label: tagsField("labels"),
  due: dateField("due"),
  title: textField("title"),
}
export const ISSUE_FILTERS_BODY_SCHEMA = filtersBodySchema(["status", "statusKind", "type", "assignee", "priority", "label", "due", "title"])

type IssueWhere = NonNullable<Parameters<typeof issuesService.paginatedList>[0]["where"]>

type ListIssuesInput = {
  page?: number
  nItems?: number
  sorter?: IssuesSorter
  filters?: StructuredFilter[]
}

/**
 * A page of issues matching `where` and `filters`, newest change first by default; `id` breaks ties,
 * so pages stay stable while a board scrolls. Shared by the issue listings.
 */
export const listIssues = async(where: IssueWhere, { page, nItems, sorter = "-updateTimestamp", filters = [] }: ListIssuesInput) => {
  const conditions = buildFilters(filters, ISSUE_FILTER_FIELDS)
  if (!conditions) {
    return fail(400, "A filter doesn't fit its field")
  }

  const { items, pagination } = await issuesService.paginatedList(
    {
      where: { ...where, AND: conditions } as IssueWhere,
      page,
      nItems,
      orderBy: [sorter, sorter.startsWith("-") ? "-id" : "id"],
    },
    { with: ISSUE_WITH },
  )
  const counts = await checklistCounts(items.map(item => item.id))
  return ok({ items: items.map(item => toListItem(item, counts.get(item.id))), pagination })
}

/** A page of a department's issues; shared by the route and the MCP tool. */
export const listDepartmentIssues = ({ departmentId, ...input }: { departmentId: number } & ListIssuesInput) =>
  listIssues({ departmentId }, input)

export const ISSUES_PAGE_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    items: { type: "array", items: issueListItemSchema },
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
} as const

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list-by-department",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issues"],
      operationId: "listDepartmentIssues",
      summary: "List a department's issues, filtered and sorted",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          page: { type: "number" },
          nItems: { type: "number" },
          sorter: { type: "string", enum: SORTER_ENUM },
          filters: ISSUE_FILTERS_BODY_SCHEMA,
        },
        required: ["handler"],
      },
      response: {
        200: ISSUES_PAGE_RESPONSE_SCHEMA,
        400: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      const result = await listDepartmentIssues({ departmentId: handler.targetDepartmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
