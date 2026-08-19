import { AsyncLocalStorage } from "node:async_hooks"
import { drizzle } from "./instance"

/**
 * The transaction handle exposed inside `drizzle.transaction(tx => ...)` has
 * the same query surface as `drizzle`, but is structurally narrower (e.g. no
 * `$client`).
 */
export type DbHandle = typeof drizzle
export type DbOrTx = DbHandle | Parameters<Parameters<DbHandle["transaction"]>[0]>[0]

const txStorage = new AsyncLocalStorage<DbOrTx>()

/**
 * The active drizzle handle: the current transaction if we're inside
 * {@link transaction}, otherwise the singleton.
 */
export const db = (): DbOrTx => txStorage.getStore() ?? drizzle

/**
 * Run `fn` inside a transaction. Any service method called from `fn`
 * (directly or indirectly) automatically uses the same transaction.
 *
 * Nested calls reuse the outer transaction (no savepoints). If `fn` rejects,
 * the whole transaction is rolled back. For partial rollback, open an explicit
 * savepoint via `db().transaction(...)` directly.
 */
export const transaction = <T>(fn: () => Promise<T>): Promise<T> => {
  if (txStorage.getStore()) {
    return fn()
  }
  return drizzle.transaction(tx => txStorage.run(tx, fn))
}
