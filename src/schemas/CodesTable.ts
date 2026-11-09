import { index, integer, pgEnum, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { usersTable } from "./UsersTable"
import { CODE_TYPE } from "$types/codes"

export const codeTypeEnum = pgEnum("CODE_TYPE", [CODE_TYPE.INVITE, CODE_TYPE.RESET_PASSWORD, CODE_TYPE.SIGN_UP])

// One-time codes sent in email links (see $utils/auth/codes): only their SHA-256 is stored,
// so a leaked table can't be used to complete an invite or reset a password
export const codesTable = pgTable("Codes", {
  id: serial().primaryKey(),
  codeHash: varchar({ length: 64 }).notNull().unique(),
  type: codeTypeEnum().notNull(),
  userId: integer().notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  usedAt: timestamp({ withTimezone: true }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.userId, table.type),
])

export type CodeSchema = typeof codesTable.$inferSelect
export type NewCodeSchema = typeof codesTable.$inferInsert
