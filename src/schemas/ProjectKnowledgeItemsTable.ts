import { index, integer, pgTable, serial, timestamp, unique } from "drizzle-orm/pg-core"
import { projectsTable } from "./ProjectsTable"
import { knowledgeItemsTable } from "./KnowledgeItemsTable"
import { usersTable } from "./UsersTable"

// The knowledge a project's team uses: items linked from any space of its organization. A link grants no
// access: each member still sees only the items of the spaces they read
export const projectKnowledgeItemsTable = pgTable("ProjectKnowledgeItems", {
  id: serial().primaryKey(),
  projectId: integer().notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  itemId: integer().notNull().references(() => knowledgeItemsTable.id, { onDelete: "cascade" }),
  linkedById: integer().references(() => usersTable.id, { onDelete: "set null" }),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique().on(table.projectId, table.itemId),
  index().on(table.itemId),
])

export type ProjectKnowledgeItemSchema = typeof projectKnowledgeItemsTable.$inferSelect
