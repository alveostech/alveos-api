import { boolean, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"

export const USER_ROLES = ["customer", "staff"] as const
export type UserRole = typeof USER_ROLES[number]

export const usersTable = pgTable("Users", {
  id: serial().primaryKey(),
  name: varchar({ length: 255 }).notNull(),
  email: varchar({ length: 255 }).notNull().unique(),
  passwordHash: varchar({ length: 255 }),
  role: varchar({ length: 32 }).notNull().default("customer" satisfies UserRole),
  blocked: boolean().notNull().default(false),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
})

export type UserSchema = typeof usersTable.$inferSelect
export type NewUserSchema = typeof usersTable.$inferInsert
