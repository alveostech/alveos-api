import { integer, jsonb, pgTable, timestamp, varchar } from "drizzle-orm/pg-core"
import { usersTable } from "./UsersTable"

export const sessionsTable = pgTable("Sessions", {
  id: varchar({ length: 128 }).primaryKey(),
  userId: integer().notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  cookie: jsonb().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
})
