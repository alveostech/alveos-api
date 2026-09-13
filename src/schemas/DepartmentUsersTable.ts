import { integer, pgEnum, pgTable, serial, timestamp, unique } from "drizzle-orm/pg-core"
import { departmentsTable } from "./DepartmentsTable"
import { organizationUsersTable } from "./OrganizationUsersTable"
import { DEPARTMENT_USER_ROLE } from "$types/departments"

export const departmentUserRoleEnum = pgEnum("DEPARTMENT_USER_ROLE", [DEPARTMENT_USER_ROLE.ADMIN, DEPARTMENT_USER_ROLE.MEMBER])

export const departmentUsersTable = pgTable("DepartmentUsers", {
  id: serial().primaryKey(),
  departmentId: integer().notNull().references(() => departmentsTable.id, { onDelete: "cascade" }),
  organizationUserId: integer().notNull().references(() => organizationUsersTable.id, { onDelete: "cascade" }),
  role: departmentUserRoleEnum().notNull(),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique().on(table.departmentId, table.organizationUserId),
])

export type DepartmentUserSchema = typeof departmentUsersTable.$inferSelect
export type NewDepartmentUserSchema = typeof departmentUsersTable.$inferInsert
