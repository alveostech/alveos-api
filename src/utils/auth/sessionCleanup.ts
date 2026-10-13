import { lt } from "drizzle-orm"
import { db } from "$utils/drizzle"
import { sessionsTable } from "$schemas/SessionsTable"

const CLEANUP_INTERVAL_MS = 60 * 60 * 1000

/** Deletes the sessions past their expiry: the store already ignores them, this keeps the table small. */
export const deleteExpiredSessions = async() => {
  const deleted = await db().delete(sessionsTable).where(lt(sessionsTable.expiresAt, new Date())).returning({ id: sessionsTable.id })
  return deleted.length
}

/** Runs the cleanup now and then hourly; a failed run is logged and retried at the next one. */
export const startExpiredSessionsCleanup = () => {
  const run = () => {
    deleteExpiredSessions().catch((error: unknown) => console.error("Expired sessions cleanup failed", error))
  }
  run()
  // doesn't keep the process alive on its own
  setInterval(run, CLEANUP_INTERVAL_MS).unref()
}
