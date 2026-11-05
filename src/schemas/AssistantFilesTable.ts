import { index, integer, pgEnum, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { organizationsTable } from "./OrganizationsTable"
import { usersTable } from "./UsersTable"
import { ASSISTANT_FILE_STATUS } from "$types/assistant"

export const assistantFileStatusEnum = pgEnum("ASSISTANT_FILE_STATUS", [
  ASSISTANT_FILE_STATUS.PENDING,
  ASSISTANT_FILE_STATUS.READY,
])

// A file someone gave Alvy to read, in the assistantFiles bucket at s3Key. Only its uploader can
// send it with a question, and only in the organization it was uploaded in
export const assistantFilesTable = pgTable("AssistantFiles", {
  id: serial().primaryKey(),
  organizationId: integer().notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  uploaderId: integer().notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  s3Key: varchar({ length: 1024 }).notNull().unique(),
  fileName: varchar({ length: 255 }).notNull(),
  mimeType: varchar({ length: 255 }).notNull(),
  size: integer().notNull(),
  status: assistantFileStatusEnum().notNull().default(ASSISTANT_FILE_STATUS.PENDING),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.uploaderId, table.organizationId),
])

export type AssistantFileSchema = typeof assistantFilesTable.$inferSelect
export type NewAssistantFileSchema = typeof assistantFilesTable.$inferInsert
