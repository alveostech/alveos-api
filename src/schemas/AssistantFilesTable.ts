import { bigint, index, integer, pgEnum, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { assistantExchangesTable } from "./AssistantExchangesTable"
import { organizationsTable } from "./OrganizationsTable"
import { transcriptionsTable } from "./TranscriptionsTable"
import { usersTable } from "./UsersTable"
import { ASSISTANT_FILE_STATUS } from "$types/assistant"

export const assistantFileStatusEnum = pgEnum("ASSISTANT_FILE_STATUS", [
  ASSISTANT_FILE_STATUS.PENDING,
  ASSISTANT_FILE_STATUS.TRANSCRIBING,
  ASSISTANT_FILE_STATUS.READY,
  ASSISTANT_FILE_STATUS.FAILED,
])

// A file someone gave Alvy to read, in the assistantFiles bucket at s3Key. Only its uploader can
// send it with a question, and only in the organization it was uploaded in. In a saved conversation it
// belongs to the question it went with (exchangeId); a quick question's files stay without
export const assistantFilesTable = pgTable("AssistantFiles", {
  id: serial().primaryKey(),
  organizationId: integer().notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  uploaderId: integer().notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  s3Key: varchar({ length: 1024 }).notNull().unique(),
  fileName: varchar({ length: 255 }).notNull(),
  mimeType: varchar({ length: 255 }).notNull(),
  // bigint: a video can be 2 GB, one byte past an integer
  size: bigint({ mode: "number" }).notNull(),
  // recordings only: as measured in the browser, then as transcribed
  durationSeconds: integer(),
  // recordings only, from the upload's confirmation; deleted with the file (deleteConversation)
  transcriptionId: integer().references(() => transcriptionsTable.id, { onDelete: "set null" }),
  status: assistantFileStatusEnum().notNull().default(ASSISTANT_FILE_STATUS.PENDING),
  // deleted with its conversation, S3 object first (deleteAssistantConversation)
  exchangeId: integer().references(() => assistantExchangesTable.id, { onDelete: "set null" }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.uploaderId, table.organizationId),
  index().on(table.exchangeId),
  index().on(table.transcriptionId),
])

export type AssistantFileSchema = typeof assistantFilesTable.$inferSelect
export type NewAssistantFileSchema = typeof assistantFilesTable.$inferInsert
