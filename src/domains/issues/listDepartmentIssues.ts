import { issueListItemSchema } from "./schema"
import { offTriage } from "./fields"
import { ISSUE_WITH, checklistCounts, toListItem } from "./issues"
import { shareCounts } from "./shares"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { issuesTable } from "$schemas/IssuesTable"
import { JsonSchemaFastifyInstance } from "$types"
import { FILTER_OPERATOR } from "$types/filters"
import { CUSTOM_FIELD_KIND, ISSUE_PRIORITY, ISSUE_STATUS_KIND } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { issueVisibleTo } from "$utils/auth/issueVisibility"
import { requireRole } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { SortableField } from "$utils/drizzle/CrudMixin"
import { buildFilters, dateField, enumField, filtersBodySchema, idField, tagsField, textField, type FilterField, type StructuredFilter } from "$utils/drizzle/filters"
import service from "$utils/service"

const issuesService = service("issues")
const customFieldsService = service("customFields")

const SORTABLE_FIELDS = ["number", "priority", "due", "openedAt", "updateTimestamp"] as const
type IssuesSorter = SortableField<"issuesTable">
export const SORTER_ENUM = SORTABLE_FIELDS.flatMap(field => [field, `-${field}`]) as IssuesSorter[]

/** A custom field as a filter's `field`: `custom:<field id>`. Only a listing of one department takes them. */
const CUSTOM_FILTER = /^custom:(\d+)$/

/** One custom field as a filter: its values live in `IssueFieldValues`, reached through the issue's relation. */
const customFilterField = (fieldId: number, kind: CUSTOM_FIELD_KIND): FilterField => filter => {
  const hasValue = (condition: Record<string, unknown>) => ({ fieldValues: { fieldId, ...condition } })
  if (kind === CUSTOM_FIELD_KIND.TEXT) {
    const condition = textField("text")(filter)
    return condition && hasValue(condition)
  }
  if (kind === CUSTOM_FIELD_KIND.DATE) {
    const condition = dateField("date")(filter)
    return condition && hasValue(condition)
  }
  const condition = idField("optionId")({ operator: FILTER_OPERATOR.IS_ANY_OF, values: filter.values })
  if (!condition) {
    return null
  }
  if (filter.operator === FILTER_OPERATOR.IS_ANY_OF) {
    return hasValue(condition)
  }
  return filter.operator === FILTER_OPERATOR.IS_NONE_OF ? { NOT: hasValue(condition) } : null
}

/** The filterable fields for the department's custom fields named in `filters`. */
export const customFilterFields = async(departmentId: number, filters: StructuredFilter[]) => {
  const ids = filters.flatMap(({ field }) => {
    const id = CUSTOM_FILTER.exec(field)?.[1]
    return id ? [Number(id)] : []
  })
  if (ids.length === 0) {
    return {}
  }
  const fields = await customFieldsService.list({ where: { departmentId, id: { in: ids } }, columns: { id: true, kind: true } })
  return Object.fromEntries(fields.map(field => [`custom:${field.id}`, customFilterField(field.id, field.kind)]))
}

const statusKindField = enumField("kind", Object.values(ISSUE_STATUS_KIND))

/** What an issue listing can be filtered by: the issue's own fields (custom fields come later). */
export const ISSUE_FILTER_FIELDS: Record<string, FilterField> = {
  department: idField("departmentId"),
  project: idField("projectId", { nullable: true }),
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
export const ISSUE_FILTERS_BODY_SCHEMA = filtersBodySchema(["department", "project", "status", "statusKind", "type", "assignee", "priority", "label", "due", "title"])

// the same, plus custom fields: one department's listing is the only one that takes them
export const DEPARTMENT_ISSUE_FILTERS_BODY_SCHEMA = {
  ...ISSUE_FILTERS_BODY_SCHEMA,
  items: {
    ...ISSUE_FILTERS_BODY_SCHEMA.items,
    properties: {
      ...ISSUE_FILTERS_BODY_SCHEMA.items.properties,
      field: { type: "string", pattern: `^(${ISSUE_FILTERS_BODY_SCHEMA.items.properties.field.enum.join("|")}|custom:\\d+)$` },
    },
  },
} as const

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
export const listIssues = async(
  where: IssueWhere,
  { page, nItems, sorter = "-updateTimestamp", filters = [] }: ListIssuesInput,
  extraFields: Record<string, FilterField> = {},
) => {
  const conditions = buildFilters(filters, { ...ISSUE_FILTER_FIELDS, ...extraFields })
  if (!conditions) {
    return fail(400, "A filter doesn't fit its field")
  }

  const { items, pagination } = await issuesService.paginatedList(
    {
      where: { ...where, AND: [...(where.AND ?? []), ...conditions] } as IssueWhere,
      page,
      nItems,
      orderBy: [sorter, sorter.startsWith("-") ? "-id" : "id"],
    },
    { with: ISSUE_WITH },
  )
  const ids = items.map(item => item.id)
  const [counts, shares] = await Promise.all([checklistCounts(ids), shareCounts(ids)])
  return ok({ items: items.map(item => toListItem(item, counts.get(item.id), shares.get(item.id))), pagination })
}

/** A page of a department's issues, without those waiting for triage; shared by the route and the MCP tool. */
export const listDepartmentIssues = async({ departmentId, userId, filters = [], ...input }: { departmentId: number, userId: number } & ListIssuesInput) =>
  listIssues(
    { departmentId, RAW: table => offTriage(table as typeof issuesTable), AND: [issueVisibleTo(userId)] },
    { ...input, filters },
    await customFilterFields(departmentId, filters),
  )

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
          filters: DEPARTMENT_ISSUE_FILTERS_BODY_SCHEMA,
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
      const result = await listDepartmentIssues({ departmentId: handler.targetDepartmentId, userId: req.user?.id ?? 0, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
