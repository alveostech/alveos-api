import { index, integer, jsonb, pgEnum, pgTable, serial, timestamp } from "drizzle-orm/pg-core"
import { organizationsTable } from "./OrganizationsTable"
import { usersTable } from "./UsersTable"
import { STAFF_AUDIT_ACTION, type StaffAuditDetails } from "$types/staff"

export const staffAuditActionEnum = pgEnum("STAFF_AUDIT_ACTION", [
  STAFF_AUDIT_ACTION.STAFF_INVITED,
  STAFF_AUDIT_ACTION.STAFF_INVITE_RESENT,
  STAFF_AUDIT_ACTION.STAFF_REVOKED,
  STAFF_AUDIT_ACTION.AI_MODEL_PRICE_SET,
  STAFF_AUDIT_ACTION.USER_BLOCKED,
  STAFF_AUDIT_ACTION.USER_UNBLOCKED,
  STAFF_AUDIT_ACTION.ORGANIZATION_BLOCKED,
  STAFF_AUDIT_ACTION.ORGANIZATION_UNBLOCKED,
  STAFF_AUDIT_ACTION.AI_PROMPT_DRAFT_SAVED,
  STAFF_AUDIT_ACTION.AI_PROMPT_ACTIVATED,
  STAFF_AUDIT_ACTION.AI_PROMPT_RESET,
  STAFF_AUDIT_ACTION.CREDIT_PLAN_SET,
  STAFF_AUDIT_ACTION.CREDITS_GRANTED,
])

// Who on the staff did what, from the staff dashboard: written in the same transaction as the action.
// The log outlives what it's about: deleting an account or an organization only clears the reference
export const staffAuditLogTable = pgTable("StaffAuditLog", {
  id: serial().primaryKey(),
  // null once the staff member's account is deleted
  actorId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  action: staffAuditActionEnum().notNull(),
  // the account the action was about, if any
  targetUserId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  // the organization the action was about, if any
  targetOrganizationId: integer().references(() => organizationsTable.id, { onDelete: "set null" }),
  // shape per `action`, see StaffAuditDetails
  details: jsonb().$type<StaffAuditDetails[STAFF_AUDIT_ACTION]>().notNull(),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.creationTimestamp),
  index().on(table.targetUserId),
  index().on(table.targetOrganizationId),
])

export type StaffAuditLogSchema = typeof staffAuditLogTable.$inferSelect
export type NewStaffAuditLogSchema = typeof staffAuditLogTable.$inferInsert
