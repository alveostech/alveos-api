import { DEPARTMENT_TEMPLATE, ISSUE_PRIORITY, ISSUE_STATUS_KIND, ISSUE_TYPE_COLOR, type SlaTargets } from "$types/issues"
import type { NewIssueStatusSchema, NewIssueTypeSchema } from "$schemas"
import { t, type TKeyPath } from "$utils/i18n"
import service from "$utils/service"

const issueStatusesService = service("issueStatuses")
const issueTypesService = service("issueTypes")

/** What a type starts with when its SLA is first switched on. */
export const DEFAULT_SLA_TARGETS: SlaTargets = {
  [ISSUE_PRIORITY.URGENT]: { firstResponseHours: 1, resolutionHours: 4 },
  [ISSUE_PRIORITY.HIGH]: { firstResponseHours: 4, resolutionHours: 24 },
  [ISSUE_PRIORITY.MEDIUM]: { firstResponseHours: 8, resolutionHours: 72 },
  [ISSUE_PRIORITY.LOW]: { firstResponseHours: 24, resolutionHours: 168 },
}

type StatusPreset = { name: TKeyPath, kind: ISSUE_STATUS_KIND }
type TypePreset = { name: TKeyPath, color: ISSUE_TYPE_COLOR, customer?: true }

// every template has at least one OPEN and one DONE status
const TEMPLATES: Record<DEPARTMENT_TEMPLATE, { statuses: StatusPreset[], types: TypePreset[] }> = {
  [DEPARTMENT_TEMPLATE.SUPPORT]: {
    statuses: [
      { name: "departmentTemplates.statuses.new", kind: ISSUE_STATUS_KIND.OPEN },
      { name: "departmentTemplates.statuses.workingOnIt", kind: ISSUE_STATUS_KIND.OPEN },
      { name: "departmentTemplates.statuses.waitingForCustomer", kind: ISSUE_STATUS_KIND.WAITING },
      { name: "departmentTemplates.statuses.fixed", kind: ISSUE_STATUS_KIND.DONE },
    ],
    types: [
      { name: "departmentTemplates.types.customerRequest", color: ISSUE_TYPE_COLOR.CYAN, customer: true },
      { name: "departmentTemplates.types.internalQuestion", color: ISSUE_TYPE_COLOR.VIOLET },
    ],
  },
  [DEPARTMENT_TEMPLATE.DEVELOPMENT]: {
    statuses: [
      { name: "departmentTemplates.statuses.backlog", kind: ISSUE_STATUS_KIND.OPEN },
      { name: "departmentTemplates.statuses.inProgress", kind: ISSUE_STATUS_KIND.OPEN },
      { name: "departmentTemplates.statuses.inReview", kind: ISSUE_STATUS_KIND.OPEN },
      { name: "departmentTemplates.statuses.blocked", kind: ISSUE_STATUS_KIND.WAITING },
      { name: "departmentTemplates.statuses.released", kind: ISSUE_STATUS_KIND.DONE },
    ],
    types: [
      { name: "departmentTemplates.types.bug", color: ISSUE_TYPE_COLOR.RED },
      { name: "departmentTemplates.types.feature", color: ISSUE_TYPE_COLOR.GREEN },
      { name: "departmentTemplates.types.task", color: ISSUE_TYPE_COLOR.ZINC },
    ],
  },
  [DEPARTMENT_TEMPLATE.OPERATIONS]: {
    statuses: [
      { name: "departmentTemplates.statuses.toDo", kind: ISSUE_STATUS_KIND.OPEN },
      { name: "departmentTemplates.statuses.inProgress", kind: ISSUE_STATUS_KIND.OPEN },
      { name: "departmentTemplates.statuses.onHold", kind: ISSUE_STATUS_KIND.WAITING },
      { name: "departmentTemplates.statuses.completed", kind: ISSUE_STATUS_KIND.DONE },
    ],
    types: [
      { name: "departmentTemplates.types.request", color: ISSUE_TYPE_COLOR.BLUE },
      { name: "departmentTemplates.types.task", color: ISSUE_TYPE_COLOR.ZINC },
    ],
  },
  [DEPARTMENT_TEMPLATE.BLANK]: {
    statuses: [
      { name: "departmentTemplates.statuses.toDo", kind: ISSUE_STATUS_KIND.OPEN },
      { name: "departmentTemplates.statuses.done", kind: ISSUE_STATUS_KIND.DONE },
    ],
    types: [
      { name: "departmentTemplates.types.task", color: ISSUE_TYPE_COLOR.ZINC },
    ],
  },
}

/**
 * Seeds a new department's statuses and types from `template`, named in the request's locale.
 * Call it inside the transaction that creates the department.
 */
export const seedDepartmentTemplate = async(departmentId: number, template: DEPARTMENT_TEMPLATE) => {
  const { statuses, types } = TEMPLATES[template]

  await issueStatusesService.insert(statuses.map((status, position): NewIssueStatusSchema => ({
    departmentId,
    name: t(status.name),
    kind: status.kind,
    position,
  })))

  await issueTypesService.insert(types.map((type, position): NewIssueTypeSchema => ({
    departmentId,
    name: t(type.name),
    color: type.color,
    // the customer type: created by the public page, answered in public, under SLA
    hasRequester: type.customer ?? false,
    publicReplies: type.customer ?? false,
    slaEnabled: type.customer ?? false,
    slaTargets: DEFAULT_SLA_TARGETS,
    position,
  })))
}
