import { boolean, integer, pgTable, serial, timestamp, unique, varchar } from "drizzle-orm/pg-core"
import { organizationsTable } from "./OrganizationsTable"

export const departmentsTable = pgTable("Departments", {
  id: serial().primaryKey(),
  organizationId: integer().notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  name: varchar({ length: 255 }).notNull(),
  // prefix of every issue number, e.g. SUP → SUP-1042
  issuePrefix: varchar({ length: 10 }).notNull(),
  // close issues left in a Done status for `autoCloseDays` without a reply
  autoCloseEnabled: boolean().notNull().default(true),
  autoCloseDays: integer().notNull().default(7),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique().on(table.organizationId, table.issuePrefix),
])

export type DepartmentSchema = typeof departmentsTable.$inferSelect
export type NewDepartmentSchema = typeof departmentsTable.$inferInsert
