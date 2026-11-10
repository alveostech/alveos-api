import { integer, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"

export const organizationsTable = pgTable("Organizations", {
  id: serial().primaryKey(),
  name: varchar({ length: 255 }).notNull(),
  // days after which the archived projects, and the archived departments, are deleted by the nightly job; null: never
  archivedProjectsRetentionDays: integer(),
  archivedDepartmentsRetentionDays: integer(),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
})

export type OrganizationSchema = typeof organizationsTable.$inferSelect
export type NewOrganizationSchema = typeof organizationsTable.$inferInsert
