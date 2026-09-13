import { integer, pgEnum, pgTable, serial, timestamp, unique } from "drizzle-orm/pg-core"
import { organizationsTable } from "./OrganizationsTable"
import { usersTable } from "./UsersTable"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"

export const organizationUserRoleEnum = pgEnum("ORGANIZATION_USER_ROLE", [ORGANIZATION_USER_ROLE.ADMIN, ORGANIZATION_USER_ROLE.MEMBER])

export const organizationUsersTable = pgTable("OrganizationUsers", {
  id: serial().primaryKey(),
  organizationId: integer().notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  userId: integer().notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  role: organizationUserRoleEnum().notNull(),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique().on(table.organizationId, table.userId),
])

export type OrganizationUserSchema = typeof organizationUsersTable.$inferSelect
export type NewOrganizationUserSchema = typeof organizationUsersTable.$inferInsert
