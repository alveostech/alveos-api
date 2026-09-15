import { boolean, pgEnum, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { ACCOUNT_ROLE } from "$types/users"

export const userRoleEnum = pgEnum("USER_ROLE", [ACCOUNT_ROLE.CUSTOMER, ACCOUNT_ROLE.STAFF])

export const usersTable = pgTable("Users", {
  id: serial().primaryKey(),
  name: varchar({ length: 255 }).notNull(),
  email: varchar({ length: 255 }).notNull().unique(),
  passwordHash: varchar({ length: 255 }),
  role: userRoleEnum().notNull().default(ACCOUNT_ROLE.CUSTOMER),
  blocked: boolean().notNull().default(false),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
})

export type UserSchema = typeof usersTable.$inferSelect
export type NewUserSchema = typeof usersTable.$inferInsert
