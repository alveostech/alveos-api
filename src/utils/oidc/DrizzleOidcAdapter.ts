import { and, desc, eq, gt, isNull, lt, or } from "drizzle-orm"
import type { Adapter, AdapterPayload } from "oidc-provider"
import { db } from "$utils/drizzle"
import { oidcModelsTable, type OidcModelSchema } from "$schemas/OidcModelsTable"

/** The account ids oidc-provider hands around are our user ids, as strings. */
const toUserId = (accountId: unknown): number | null => {
  const userId = Number(accountId)
  return Number.isInteger(userId) && userId > 0 ? userId : null
}

const notExpired = () => or(isNull(oidcModelsTable.expiresAt), gt(oidcModelsTable.expiresAt, new Date()))

const toPayload = (row: OidcModelSchema | undefined): AdapterPayload | undefined => {
  if (!row) {
    return undefined
  }
  // oidc-provider reads `consumed` to reject a reused authorization code or a rotated refresh token
  return row.consumedAt ? { ...row.payload, consumed: Math.floor(row.consumedAt.getTime() / 1000) } : row.payload
}

/** oidc-provider storage on the `OidcModels` table: one adapter instance per model name. */
export default class DrizzleOidcAdapter implements Adapter {
  readonly #model: string

  constructor(model: string) {
    this.#model = model
  }

  #key(id: string) {
    return and(eq(oidcModelsTable.model, this.#model), eq(oidcModelsTable.id, id))
  }

  async upsert(id: string, payload: AdapterPayload, expiresIn: number): Promise<void> {
    const values = {
      payload,
      uid: payload.uid ?? null,
      grantId: payload.grantId ?? null,
      clientId: payload.clientId ?? null,
      accountId: toUserId(payload.accountId),
      expiresAt: expiresIn ? new Date(Date.now() + expiresIn * 1000) : null,
    }

    await db()
      .insert(oidcModelsTable)
      .values({ model: this.#model, id, ...values })
      .onConflictDoUpdate({ target: [oidcModelsTable.model, oidcModelsTable.id], set: values })
  }

  async find(id: string): Promise<AdapterPayload | undefined> {
    const [row] = await db().select().from(oidcModelsTable).where(and(this.#key(id), notExpired())).limit(1)
    return toPayload(row)
  }

  async findByUid(uid: string): Promise<AdapterPayload | undefined> {
    const [row] = await db()
      .select()
      .from(oidcModelsTable)
      .where(and(eq(oidcModelsTable.model, this.#model), eq(oidcModelsTable.uid, uid), notExpired()))
      .limit(1)
    return toPayload(row)
  }

  // the device flow is disabled, so oidc-provider never asks for this
  findByUserCode(): Promise<AdapterPayload | undefined> {
    return Promise.reject(new Error("Device flow is not supported"))
  }

  async consume(id: string): Promise<void> {
    await db().update(oidcModelsTable).set({ consumedAt: new Date() }).where(this.#key(id))
  }

  async destroy(id: string): Promise<void> {
    await db().delete(oidcModelsTable).where(this.#key(id))
  }

  async revokeByGrantId(grantId: string): Promise<void> {
    await db()
      .delete(oidcModelsTable)
      .where(and(eq(oidcModelsTable.model, this.#model), eq(oidcModelsTable.grantId, grantId)))
  }
}

/** The latest still-valid grant the user gave to the client, so they aren't asked to consent again. */
export const findLatestGrantId = async(userId: number, clientId: string): Promise<string | undefined> => {
  const [row] = await db()
    .select({ id: oidcModelsTable.id })
    .from(oidcModelsTable)
    .where(and(
      eq(oidcModelsTable.model, "Grant"),
      eq(oidcModelsTable.accountId, userId),
      eq(oidcModelsTable.clientId, clientId),
      notExpired(),
    ))
    .orderBy(desc(oidcModelsTable.expiresAt))
    .limit(1)
  return row?.id
}

/** Deletes the rows past their expiry: `find` already ignores them, this keeps the table small. */
export const deleteExpiredOidcModels = async() => {
  const deleted = await db()
    .delete(oidcModelsTable)
    .where(lt(oidcModelsTable.expiresAt, new Date()))
    .returning({ id: oidcModelsTable.id })
  return deleted.length
}
