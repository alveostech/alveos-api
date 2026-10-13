import { boolean, pgEnum, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { ACCOUNT_ROLE, AVATAR_COLOR } from "$types/users"

export const userRoleEnum = pgEnum("USER_ROLE", [ACCOUNT_ROLE.CUSTOMER, ACCOUNT_ROLE.STAFF])

export const avatarColorEnum = pgEnum("AVATAR_COLOR", [
  AVATAR_COLOR.BLUE,
  AVATAR_COLOR.CYAN,
  AVATAR_COLOR.VIOLET,
  AVATAR_COLOR.PINK,
  AVATAR_COLOR.EMERALD,
  AVATAR_COLOR.ORANGE,
  AVATAR_COLOR.SKY,
  AVATAR_COLOR.PURPLE,
])

export const usersTable = pgTable("Users", {
  id: serial().primaryKey(),
  name: varchar({ length: 255 }).notNull(),
  email: varchar({ length: 255 }).notNull().unique(),
  passwordHash: varchar({ length: 255 }),
  role: userRoleEnum().notNull().default(ACCOUNT_ROLE.CUSTOMER),
  blocked: boolean().notNull().default(false),
  // signup picks one at random; accounts created before the column existed are BLUE
  avatarColor: avatarColorEnum().notNull().default(AVATAR_COLOR.BLUE),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
})

export type UserSchema = typeof usersTable.$inferSelect
export type NewUserSchema = typeof usersTable.$inferInsert
