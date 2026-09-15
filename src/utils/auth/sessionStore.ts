import "@fastify/session"
import type { Session } from "fastify"
import service from "$utils/service"
import { db } from "$utils/drizzle"
import { sessionsTable } from "$schemas/SessionsTable"

const sessionsService = service("sessions")

export default class DrizzleSessionStore {
  async set(sessionId: string, session: Session, callback: (err?: unknown) => void): Promise<void> {
    try {
      const expiresAt = session.cookie.expires ?? new Date(Date.now() + (session.cookie.maxAge ?? 0))
      const userId = session.userId

      if (userId === undefined) {
        callback()
        return
      }

      // Upsert atomically: concurrent requests for the same session would
      // otherwise race between the existence check and the insert/update.
      await db()
        .insert(sessionsTable)
        .values({ id: sessionId, userId, cookie: session.cookie, expiresAt })
        .onConflictDoUpdate({
          target: sessionsTable.id,
          set: { userId, cookie: session.cookie, expiresAt },
        })
      callback()
    } catch (err) {
      callback(err)
    }
  }

  async get(sessionId: string, callback: (err: unknown, session?: Session | null) => void): Promise<void> {
    try {
      const row = await sessionsService.get(sessionId)
      if (!row || row.expiresAt.getTime() < Date.now()) {
        callback(null, null)
        return
      }
      const session = { cookie: row.cookie, userId: row.userId } as Session
      callback(null, session)
    } catch (err) {
      callback(err)
    }
  }

  async destroy(sessionId: string, callback: (err?: unknown) => void): Promise<void> {
    try {
      await sessionsService.delete(sessionId)
      callback()
    } catch (err) {
      callback(err)
    }
  }
}
