import { bigint, index, integer, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { assistantFileStatusEnum } from "./AssistantFilesTable"
import { creationDraftsTable } from "./CreationDraftsTable"
import { transcriptionsTable } from "./TranscriptionsTable"
import { ASSISTANT_FILE_STATUS } from "$types/assistant"

// A file the model reads for a creation draft (same lifecycle as an Alvy file); it becomes a knowledge document on confirm
export const creationDraftFilesTable = pgTable("CreationDraftFiles", {
  id: serial().primaryKey(),
  draftId: integer().notNull().references(() => creationDraftsTable.id, { onDelete: "cascade" }),
  s3Key: varchar({ length: 1024 }).notNull(),
  fileName: varchar({ length: 255 }).notNull(),
  mimeType: varchar({ length: 255 }).notNull(),
  size: bigint({ mode: "number" }).notNull(),
  status: assistantFileStatusEnum().notNull().default(ASSISTANT_FILE_STATUS.PENDING),
  // recordings only
  durationSeconds: integer(),
  transcriptionId: integer().references(() => transcriptionsTable.id, { onDelete: "set null" }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.draftId),
])

export type CreationDraftFileSchema = typeof creationDraftFilesTable.$inferSelect
export type NewCreationDraftFileSchema = typeof creationDraftFilesTable.$inferInsert
