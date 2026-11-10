import { sql } from "drizzle-orm"
import { boolean, pgEnum, pgTable, serial, timestamp, uniqueIndex, varchar } from "drizzle-orm/pg-core"
import { ACCOUNT_ROLE, AVATAR_COLOR, USER_LOCALE } from "$types/users"

export const userRoleEnum = pgEnum("USER_ROLE", [ACCOUNT_ROLE.CUSTOMER, ACCOUNT_ROLE.STAFF])

export const userLocaleEnum = pgEnum("USER_LOCALE", [USER_LOCALE.EN, USER_LOCALE.IT, USER_LOCALE.DE, USER_LOCALE.RO])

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
  // false for an invited person until they set their password from the invite link (no password before)
  accountCompleted: boolean().notNull().default(true),
  // an invite picks one at random; accounts created before the column existed are BLUE
  avatarColor: avatarColorEnum().notNull().default(AVATAR_COLOR.BLUE),
  // from the Accept-Language of their requests; null until they use the app, then emails go out in English
  locale: userLocaleEnum(),
  // the last time they used the app, to the hour (the preHandler writes it at most once an hour); null if never
  lastActiveAt: timestamp({ withTimezone: true }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  // one account per email in any case — see `findUserByEmail`
  uniqueIndex("Users_email_lower_unique").on(sql`lower(${table.email})`),
])

export type UserSchema = typeof usersTable.$inferSelect
export type NewUserSchema = typeof usersTable.$inferInsert
