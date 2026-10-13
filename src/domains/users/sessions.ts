import service from "$utils/service"

const sessionsService = service("sessions")

/** Ends every session of `userId` (e.g. once a password reset proved the old one compromised). */
export const endAllSessions = async(userId: number) => {
  const sessions = await sessionsService.list({ where: { userId }, columns: { id: true } })
  if (sessions.length > 0) {
    await sessionsService.delete(sessions.map(({ id }) => id))
  }
}

/** Ends every session of `userId` except `currentSessionId`; returns how many were ended. */
export const endOtherSessions = async(userId: number, currentSessionId: string) => {
  const others = await sessionsService.list({
    where: { userId, id: { ne: currentSessionId } },
    columns: { id: true },
  })
  if (others.length === 0) {
    return 0
  }
  return sessionsService.delete(others.map(({ id }) => id))
}
