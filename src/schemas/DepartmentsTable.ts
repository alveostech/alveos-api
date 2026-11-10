import { boolean, integer, pgTable, serial, timestamp, unique, varchar } from "drizzle-orm/pg-core"
import { organizationsTable } from "./OrganizationsTable"
import { usersTable } from "./UsersTable"

export const departmentsTable = pgTable("Departments", {
  id: serial().primaryKey(),
  organizationId: integer().notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  name: varchar({ length: 255 }).notNull(),
  // prefix of every issue number, e.g. SUP → SUP-1042
  issuePrefix: varchar({ length: 10 }).notNull(),
  // the number the department's next issue gets, taken in the transaction that creates it
  nextIssueNumber: integer().notNull().default(1),
  // close issues left in a Done status for `autoCloseDays` without a reply
  autoCloseEnabled: boolean().notNull().default(true),
  autoCloseDays: integer().notNull().default(7),
  // set when an org admin archives it: hidden from listings, its issues read-only, until restored or deleted
  archivedAt: timestamp({ withTimezone: true }),
  // null once the account is deleted
  archivedById: integer().references(() => usersTable.id, { onDelete: "set null" }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique().on(table.organizationId, table.issuePrefix),
])

export type DepartmentSchema = typeof departmentsTable.$inferSelect
export type NewDepartmentSchema = typeof departmentsTable.$inferInsert
