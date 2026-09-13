import { integer, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { organizationsTable } from "./OrganizationsTable"

export const departmentsTable = pgTable("Departments", {
  id: serial().primaryKey(),
  organizationId: integer().notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  name: varchar({ length: 255 }).notNull(),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
})

export type DepartmentSchema = typeof departmentsTable.$inferSelect
export type NewDepartmentSchema = typeof departmentsTable.$inferInsert
