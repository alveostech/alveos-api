import { index, integer, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { organizationsTable } from "./OrganizationsTable"
import { usersTable } from "./UsersTable"

// A one-off top-up of an organization's AI credits by the staff: it adds to the month it's granted in (UTC),
// on top of the monthly allowance, and isn't carried over
export const creditGrantsTable = pgTable("CreditGrants", {
  id: serial().primaryKey(),
  organizationId: integer().notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  credits: integer().notNull(),
  // why, for the staff
  reason: varchar({ length: 1000 }).notNull(),
  // null once the staff member's account is deleted
  authorId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.organizationId, table.creationTimestamp),
])

export type CreditGrantSchema = typeof creditGrantsTable.$inferSelect
export type NewCreditGrantSchema = typeof creditGrantsTable.$inferInsert
