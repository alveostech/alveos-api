import { index, integer, jsonb, pgTable, primaryKey, timestamp, varchar } from "drizzle-orm/pg-core"
import type { AdapterPayload } from "oidc-provider"
import { usersTable } from "./UsersTable"

// Storage for every oidc-provider model (Session, Interaction, Grant, AuthorizationCode, AccessToken,
// RefreshToken, ...) through `DrizzleOidcAdapter`. `model` is a plain varchar: its values are defined
// by the library, not by us, so it isn't one of our enums.
export const oidcModelsTable = pgTable("OidcModels", {
  model: varchar({ length: 64 }).notNull(),
  id: varchar({ length: 255 }).notNull(),
  payload: jsonb().$type<AdapterPayload>().notNull(),
  // copied out of the payload to look rows up by them (interaction uid, grant revocation, grant reuse)
  uid: varchar({ length: 255 }),
  grantId: varchar({ length: 255 }),
  clientId: varchar({ length: 255 }),
  // deleting a user deletes their OIDC sessions, grants and tokens
  accountId: integer().references(() => usersTable.id, { onDelete: "cascade" }),
  expiresAt: timestamp({ withTimezone: true }),
  consumedAt: timestamp({ withTimezone: true }),
}, table => [
  primaryKey({ columns: [table.model, table.id] }),
  index().on(table.uid),
  index().on(table.grantId),
  index().on(table.accountId, table.clientId),
  index().on(table.expiresAt),
])

export type OidcModelSchema = typeof oidcModelsTable.$inferSelect
export type NewOidcModelSchema = typeof oidcModelsTable.$inferInsert
