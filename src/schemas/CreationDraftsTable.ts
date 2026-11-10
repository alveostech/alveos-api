import { index, integer, jsonb, pgEnum, pgTable, serial, timestamp } from "drizzle-orm/pg-core"
import { departmentsTable } from "./DepartmentsTable"
import { organizationsTable } from "./OrganizationsTable"
import { usersTable } from "./UsersTable"
import { CREATION_DRAFT_KIND, CREATION_DRAFT_STATUS, type CreationDraftMessage, type CreationDraftProposal } from "$types/creationDrafts"

export const creationDraftKindEnum = pgEnum("CREATION_DRAFT_KIND", [CREATION_DRAFT_KIND.ORGANIZATION, CREATION_DRAFT_KIND.PROJECT, CREATION_DRAFT_KIND.ISSUE])
export const creationDraftStatusEnum = pgEnum("CREATION_DRAFT_STATUS", [CREATION_DRAFT_STATUS.OPEN, CREATION_DRAFT_STATUS.CONFIRMED])

// An organization or a project being created from files and a conversation with the model, until confirmed;
// or an issue whose fields the model reads in one file
export const creationDraftsTable = pgTable("CreationDrafts", {
  id: serial().primaryKey(),
  kind: creationDraftKindEnum().notNull(),
  creatorId: integer().notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  // a project's organization; an organization draft's own, once confirmed
  organizationId: integer().references(() => organizationsTable.id, { onDelete: "cascade" }),
  // a project draft's: the department of the admin creating it, its access check; an issue draft's: the issue's
  departmentId: integer().references(() => departmentsTable.id, { onDelete: "cascade" }),
  status: creationDraftStatusEnum().notNull().default(CREATION_DRAFT_STATUS.OPEN),
  messages: jsonb().$type<CreationDraftMessage[]>().notNull().default([]),
  // what the model found so far; null before its first answer
  proposal: jsonb().$type<CreationDraftProposal>(),
  creationTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updateTimestamp: timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, table => [
  index().on(table.creatorId, table.status),
])

export type CreationDraftSchema = typeof creationDraftsTable.$inferSelect
export type NewCreationDraftSchema = typeof creationDraftsTable.$inferInsert
