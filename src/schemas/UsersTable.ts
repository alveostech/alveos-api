import { boolean, pgEnum, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { USER_ROLE } from "$types/users"

export const userRoleEnum = pgEnum("USER_ROLE", [USER_ROLE.CUSTOMER, USER_ROLE.STAFF])

export const usersTable = pgTable("Users", {
  id: serial().primaryKey(),
  name: varchar({ length: 255 }).notNull(),
  email: varchar({ length: 255 }).notNull().unique(),
  passwordHash: varchar({ length: 255 }),
  role: userRoleEnum().notNull().default(USER_ROLE.CUSTOMER),
  blocked: boolean().notNull().default(false),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
})

export type UserSchema = typeof usersTable.$inferSelect
export type NewUserSchema = typeof usersTable.$inferInsert
