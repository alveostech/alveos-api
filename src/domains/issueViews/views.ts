import { customFilterFields, DEPARTMENT_ISSUE_FILTERS_BODY_SCHEMA, ISSUE_FILTER_FIELDS } from "$domains/issues/listDepartmentIssues"
import type { IssueViewSchema } from "$schemas"
import { ISSUE_VIEW_LAYOUT } from "$types/issues"
import { isDepartmentAdmin } from "$utils/auth/securityHook"
import { buildFilters, type StructuredFilter } from "$utils/drizzle/filters"
import service from "$utils/service"

const issueViewsService = service("issueViews")

/** A view the user can see: their own, or one shared with its department. */
export const visibleTo = (userId: number) => ({ OR: [{ ownerId: userId }, { shared: true }] })

/** Whether `filters` fit the department's listing, custom fields included, so the view can be applied. */
export const fitsDepartment = async(departmentId: number, filters: StructuredFilter[]) =>
  buildFilters(filters, { ...ISSUE_FILTER_FIELDS, ...await customFilterFields(departmentId, filters) }) !== null

export const FILTERS_MESSAGE = "A filter doesn't fit the department's issues"

/** Its owner manages a view; the department's admins manage the shared ones too. */
export const canManage = async(view: Pick<IssueViewSchema, "ownerId" | "shared" | "departmentId">, userId: number) =>
  view.ownerId === userId || (view.shared && await isDepartmentAdmin(userId, view.departmentId))

/** A view as the API returns it, for `userId`. */
export const toIssueView = async(view: IssueViewSchema, userId: number) => {
  const { creationTimestamp: _created, updateTimestamp: _updated, ...rest } = view
  return { ...rest, canManage: await canManage(view, userId) }
}

/** The view `viewId` if `userId` sees it in the department, else `null`. */
export const findVisible = async(departmentId: number, viewId: number, userId: number) =>
  (await issueViewsService.list({ where: { id: viewId, departmentId, ...visibleTo(userId) }, limit: 1 }))[0] ?? null

// the parts of a view a save can set, in create and update bodies alike
export const VIEW_BODY_PROPERTIES = {
  // at least one non-whitespace character
  name: { type: "string", maxLength: 255, pattern: "\\S" },
  layout: { type: "string", enum: [ISSUE_VIEW_LAYOUT.BOARD, ISSUE_VIEW_LAYOUT.LIST] },
  filters: DEPARTMENT_ISSUE_FILTERS_BODY_SCHEMA,
  hiddenStatusIds: { type: "array", items: { type: "number" }, uniqueItems: true },
  shared: { type: "boolean" },
} as const
