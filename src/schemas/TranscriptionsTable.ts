import { index, integer, jsonb, pgEnum, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { creationDraftsTable } from "./CreationDraftsTable"
import { organizationsTable } from "./OrganizationsTable"
import { usersTable } from "./UsersTable"
import {
  TRANSCRIPTION_FAILURE,
  TRANSCRIPTION_PROVIDER,
  TRANSCRIPTION_SOURCE,
  TRANSCRIPTION_STATUS,
  type TranscriptLine,
  type TranscriptSpeaker,
} from "$types/transcriptions"

export const transcriptionSourceEnum = pgEnum("TRANSCRIPTION_SOURCE", [
  TRANSCRIPTION_SOURCE.ASSISTANT_FILE,
  TRANSCRIPTION_SOURCE.ISSUE_ATTACHMENT,
  TRANSCRIPTION_SOURCE.KNOWLEDGE_DOCUMENT,
  TRANSCRIPTION_SOURCE.CREATION_DRAFT_FILE,
])

export const transcriptionStatusEnum = pgEnum("TRANSCRIPTION_STATUS", [
  TRANSCRIPTION_STATUS.QUEUED,
  TRANSCRIPTION_STATUS.PROCESSING,
  TRANSCRIPTION_STATUS.DONE,
  TRANSCRIPTION_STATUS.FAILED,
])

export const transcriptionFailureEnum = pgEnum("TRANSCRIPTION_FAILURE", [
  TRANSCRIPTION_FAILURE.UNSUPPORTED,
  TRANSCRIPTION_FAILURE.UNAVAILABLE,
  TRANSCRIPTION_FAILURE.FAILED,
])

export const transcriptionProviderEnum = pgEnum("TRANSCRIPTION_PROVIDER", [
  TRANSCRIPTION_PROVIDER.MOCK,
  TRANSCRIPTION_PROVIDER.AWS_TRANSCRIBE,
])

// A recording turned into text in the background, for whichever row points to it (an Alvy file, an issue
// attachment): its media is the object at s3Key in the source's bucket. Owners delete it with themselves
export const transcriptionsTable = pgTable("Transcriptions", {
  id: serial().primaryKey(),
  // whose usage it is; null for a recording of an organization being created (creationDraftId), until it's confirmed
  organizationId: integer().references(() => organizationsTable.id, { onDelete: "cascade" }),
  creationDraftId: integer().references(() => creationDraftsTable.id, { onDelete: "cascade" }),
  // null for no one in particular, or once the account is deleted
  uploaderId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  source: transcriptionSourceEnum().notNull(),
  s3Key: varchar({ length: 1024 }).notNull(),
  mimeType: varchar({ length: 255 }).notNull(),
  provider: transcriptionProviderEnum().notNull(),
  status: transcriptionStatusEnum().notNull().default(TRANSCRIPTION_STATUS.QUEUED),
  // FAILED only
  failure: transcriptionFailureEnum(),
  // the provider's job, from PROCESSING on
  providerJobId: varchar({ length: 255 }),
  // as measured in the browser until DONE, then as transcribed
  durationSeconds: integer().notNull(),
  // DONE only
  language: varchar({ length: 32 }),
  lines: jsonb().$type<TranscriptLine[]>(),
  // DONE only: one per label on the lines, in the order they first speak
  speakers: jsonb().$type<TranscriptSpeaker[]>(),
  startedTimestamp: timestamp({ withTimezone: true }),
  finishedTimestamp: timestamp({ withTimezone: true }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.organizationId),
])

export type TranscriptionSchema = typeof transcriptionsTable.$inferSelect
export type NewTranscriptionSchema = typeof transcriptionsTable.$inferInsert
