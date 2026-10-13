import service from "$utils/service"

const sessionsService = service("sessions")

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
