import { pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"

export const usersTable = pgTable("Users", {
  id: serial().primaryKey(),
  name: varchar({ length: 255 }).notNull(),
  email: varchar({ length: 255 }).notNull().unique(),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
})

export type UserSchema = typeof usersTable.$inferSelect
export type NewUserSchema = typeof usersTable.$inferInsert
