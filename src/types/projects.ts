export enum PROJECT_STATUS {
  ACTIVE = "ACTIVE",
  COMPLETED = "COMPLETED",
  ARCHIVED = "ARCHIVED",
}

/** Who can add and remove a project's members. */
export enum PROJECT_MEMBER_MANAGERS {
  ADMINS = "ADMINS",
  MEMBERS = "MEMBERS",
}

/** Who can share one of the project's issues with someone outside it. */
export enum PROJECT_ISSUE_SHARERS {
  ADMINS = "ADMINS",
  MEMBERS = "MEMBERS",
  EVERYONE = "EVERYONE",
}

export enum PROJECT_USER_ROLE {
  ADMIN = "ADMIN",
  MEMBER = "MEMBER",
}

/** How long org admins can restore an archived project before the archived projects job deletes it. */
export const ARCHIVED_PROJECT_DAYS = 90
