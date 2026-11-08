/**
 * Request-scoped authorization roles used by `securityHook`/`config.security`.
 * Distinct from `ACCOUNT_ROLE` (the DB-persisted `Users.role` column): `CUSTOMER_ACCOUNT`/`STAFF_ACCOUNT`
 * mirror it statically from `req.user.role`, while `ORGANIZATION_ADMIN`/`DEPARTMENT_ADMIN` are computed
 * per-request from `OrganizationUsers`/`DepartmentUsers` membership — never stored on a user row.
 */
export enum USER_ROLE {
  CUSTOMER_ACCOUNT = "CUSTOMER_ACCOUNT",
  STAFF_ACCOUNT = "STAFF_ACCOUNT",
  ORGANIZATION_ADMIN = "ORGANIZATION_ADMIN",
  DEPARTMENT_ADMIN = "DEPARTMENT_ADMIN",
  ORGANIZATION_MEMBER = "ORGANIZATION_MEMBER",
  DEPARTMENT_MEMBER = "DEPARTMENT_MEMBER",
  /** In the project: see `getUserRoles`. */
  PROJECT_MEMBER = "PROJECT_MEMBER",
  /** A project admin, or its supervision (org admins, lead department admins). Always a `PROJECT_MEMBER` too. */
  PROJECT_ADMIN = "PROJECT_ADMIN",
  /** A `PROJECT_MEMBER` of a project that isn't archived: can still change its content (e.g. its knowledge). */
  PROJECT_ACTIVE_MEMBER = "PROJECT_ACTIVE_MEMBER",
  /** The issue is in a project of the user's: everything a department member does on it, except sharing and moving it. */
  PROJECT_ISSUE = "PROJECT_ISSUE",
  /** The issue was shared with the user: read and comment only. See `getUserRoles`. */
  ISSUE_SHARED = "ISSUE_SHARED",
}
