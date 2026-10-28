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

/** SLA targets in hours for one priority. */
export type SlaTarget = { firstResponseHours: number, resolutionHours: number }

export type SlaTargets = Record<ISSUE_PRIORITY, SlaTarget>
