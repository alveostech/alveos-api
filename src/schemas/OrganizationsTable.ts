import { type AnyPgColumn, integer, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { usersTable } from "./UsersTable"

export const organizationsTable = pgTable("Organizations", {
  id: serial().primaryKey(),
  name: varchar({ length: 255 }).notNull(),
  // days after which the archived projects, and the archived departments, are deleted by the nightly job; null: never
  archivedProjectsRetentionDays: integer(),
  archivedDepartmentsRetentionDays: integer(),
  // blocked by the staff: read-only for its members, no AI and no background work until unblocked; null when not
  blockedAt: timestamp({ withTimezone: true }),
  // why, for the staff only (never shown to members)
  blockedReason: varchar({ length: 1000 }),
  blockedById: integer().references((): AnyPgColumn => usersTable.id, { onDelete: "set null" }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
})

export type OrganizationSchema = typeof organizationsTable.$inferSelect
export type NewOrganizationSchema = typeof organizationsTable.$inferInsert
