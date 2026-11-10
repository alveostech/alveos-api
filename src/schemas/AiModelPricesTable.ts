import { index, integer, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core"
import { usersTable } from "./UsersTable"

// What a model costs, set by the staff. A change is a new row: a model's price is its latest one, and the
// rows before it are its history. Amounts in micro-USD (1 USD = 1,000,000), so they stay whole numbers
export const aiModelPricesTable = pgTable("AiModelPrices", {
  id: serial().primaryKey(),
  // as AiUsage.modelId records it
  modelId: varchar({ length: 255 }).notNull(),
  inputMicroUsdPerMTok: integer().notNull(),
  outputMicroUsdPerMTok: integer().notNull(),
  // for a transcription model, billed by the minute of audio; null for every other model
  audioMicroUsdPerMinute: integer(),
  // null once the staff member's account is deleted
  authorId: integer().references(() => usersTable.id, { onDelete: "set null" }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  index().on(table.modelId, table.creationTimestamp),
])

export type AiModelPriceSchema = typeof aiModelPricesTable.$inferSelect
export type NewAiModelPriceSchema = typeof aiModelPricesTable.$inferInsert
