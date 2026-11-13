/** What a department's status means to the platform, whatever its name. */
export enum ISSUE_STATUS_KIND {
  OPEN = "OPEN",
  WAITING = "WAITING",
  DONE = "DONE",
}

/** Fixed system field, never customised: SLA and sorting depend on it. */
export enum ISSUE_PRIORITY {
  URGENT = "URGENT",
  HIGH = "HIGH",
  MEDIUM = "MEDIUM",
  LOW = "LOW",
}

/** Badge colour of an issue type. */
export enum ISSUE_TYPE_COLOR {
  ZINC = "ZINC",
  RED = "RED",
  ORANGE = "ORANGE",
  AMBER = "AMBER",
  GREEN = "GREEN",
  CYAN = "CYAN",
  BLUE = "BLUE",
  VIOLET = "VIOLET",
}

/** What a new department's statuses and types are seeded from; the department doesn't remember it. */
export enum DEPARTMENT_TEMPLATE {
  SUPPORT = "SUPPORT",
  DEVELOPMENT = "DEVELOPMENT",
  OPERATIONS = "OPERATIONS",
  BLANK = "BLANK",
}

/** What a custom field holds. */
export enum CUSTOM_FIELD_KIND {
  TEXT = "TEXT",
  SINGLE_SELECT = "SINGLE_SELECT",
  MULTI_SELECT = "MULTI_SELECT",
  DATE = "DATE",
}

/** SLA targets in hours for one priority. */
export type SlaTarget = { firstResponseHours: number, resolutionHours: number }

export type SlaTargets = Record<ISSUE_PRIORITY, SlaTarget>

/** Where an issue came from. */
export enum ISSUE_CHANNEL {
  INTERNAL = "INTERNAL",
  PUBLIC_PAGE = "PUBLIC_PAGE",
  EMAIL = "EMAIL",
}

/** Where a change to an issue (an activity-log line, a message) was made from. */
export enum ISSUE_ORIGIN {
  /** By hand, in the app. */
  UI = "UI",
  /** An action Alvy proposed and the person confirmed. */
  ALVY = "ALVY",
  /** A client of the MCP server, e.g. Claude, acting as the person. */
  MCP = "MCP",
  PUBLIC_PAGE = "PUBLIC_PAGE",
  EMAIL = "EMAIL",
}

/** Where an issue attachment's upload stands: declared, or its file found in storage. */
export enum ISSUE_ATTACHMENT_STATUS {
  PENDING = "PENDING",
  READY = "READY",
}

/** One line of an issue's activity log. */
export enum ISSUE_EVENT_KIND {
  CREATED = "CREATED",
  STATUS_CHANGED = "STATUS_CHANGED",
  ASSIGNEE_CHANGED = "ASSIGNEE_CHANGED",
  PRIORITY_CHANGED = "PRIORITY_CHANGED",
  DUE_CHANGED = "DUE_CHANGED",
  LABELS_CHANGED = "LABELS_CHANGED",
  CHECKLIST_ITEM_ADDED = "CHECKLIST_ITEM_ADDED",
  CHECKLIST_ITEM_UPDATED = "CHECKLIST_ITEM_UPDATED",
  FIELD_VALUE_CHANGED = "FIELD_VALUE_CHANGED",
  SHARED = "SHARED",
  UNSHARED = "UNSHARED",
  DEPARTMENT_CHANGED = "DEPARTMENT_CHANGED",
  PROJECT_CHANGED = "PROJECT_CHANGED",
}

/**
 * What each event records. Statuses and people are stored by id, so a rename shows
 * everywhere, history included; `due` is a local calendar date, YYYY-MM-DD.
 */
export type IssueEventPayloads = {
  [ISSUE_EVENT_KIND.CREATED]: Record<string, never>
  [ISSUE_EVENT_KIND.STATUS_CHANGED]: { fromStatusId: number, toStatusId: number }
  [ISSUE_EVENT_KIND.ASSIGNEE_CHANGED]: { fromUserId: number | null, toUserId: number | null }
  [ISSUE_EVENT_KIND.PRIORITY_CHANGED]: { from: ISSUE_PRIORITY, to: ISSUE_PRIORITY }
  [ISSUE_EVENT_KIND.DUE_CHANGED]: { from: string | null, to: string | null }
  [ISSUE_EVENT_KIND.LABELS_CHANGED]: { from: string[], to: string[] }
  [ISSUE_EVENT_KIND.CHECKLIST_ITEM_ADDED]: { itemId: number, text: string }
  // `text` is the item's wording before the save; `changes` holds only what the save changed
  [ISSUE_EVENT_KIND.CHECKLIST_ITEM_UPDATED]: {
    itemId: number
    text: string
    changes: { text?: string, assigneeId?: number | null, due?: string | null, reminder?: boolean }
  }
  // `to` is what the field holds after the change: text, a date or option ids, null once cleared
  [ISSUE_EVENT_KIND.FIELD_VALUE_CHANGED]: { fieldId: number, to: string | number[] | null }
  [ISSUE_EVENT_KIND.SHARED]: { userId: number }
  [ISSUE_EVENT_KIND.UNSHARED]: { userId: number }
  // `fromKey` is the issue's key before the move, e.g. SUP-12
  [ISSUE_EVENT_KIND.DEPARTMENT_CHANGED]: { fromDepartmentId: number, toDepartmentId: number, fromKey: string }
  [ISSUE_EVENT_KIND.PROJECT_CHANGED]: { fromProjectId: number | null, toProjectId: number | null }
}

export type IssueEventPayload = IssueEventPayloads[ISSUE_EVENT_KIND]

/** How a saved view shows its issues. */
export enum ISSUE_VIEW_LAYOUT {
  BOARD = "BOARD",
  LIST = "LIST",
}

/** The SLA target an issue is working towards: its first response, then its resolution. */
export enum ISSUE_SLA_TARGET {
  FIRST_RESPONSE = "FIRST_RESPONSE",
  RESOLUTION = "RESOLUTION",
}
