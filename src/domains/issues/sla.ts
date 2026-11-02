import type { IssueSchema } from "$schemas"
import { ISSUE_PRIORITY, ISSUE_SLA_TARGET, ISSUE_STATUS_KIND, type SlaTargets } from "$types/issues"

// The SLA clock, counted 24/7. It runs while the issue is in an Open status and stops in Waiting
// and Done ones, so a reopened issue goes on from where it was. Targets come from the issue's type
// and priority as they are now: changing either moves the due dates, counted from the opening.

const MINUTE_MS = 60 * 1000

/** What of its type the SLA needs: load it with the issue (e.g. `type: { columns: SLA_TYPE_COLUMNS }`). */
export const SLA_TYPE_COLUMNS = { slaEnabled: true, slaTargets: true } as const

type SlaClock = Pick<IssueSchema, "openedAt" | "closedAt" | "updateTimestamp" | "slaStoppedSince" | "slaStoppedMinutes">

type SlaIssue = SlaClock & Pick<IssueSchema, "priority" | "firstResponseMinutes"> & {
  status: { kind: ISSUE_STATUS_KIND }
  type: { slaEnabled: boolean, slaTargets: SlaTargets }
}

const minutesBetween = (from: Date, to: Date) => Math.max(0, Math.floor((to.getTime() - from.getTime()) / MINUTE_MS))

const stops = (kind: ISSUE_STATUS_KIND) => kind !== ISSUE_STATUS_KIND.OPEN

/** Since when the clock is stopped, or null while it runs. An issue stopped before the clock was recorded counts from its closing, or last change. */
const stoppedSince = (issue: SlaClock & { status: { kind: ISSUE_STATUS_KIND } }) =>
  stops(issue.status.kind) ? issue.slaStoppedSince ?? issue.closedAt ?? issue.updateTimestamp : null

/** Minutes the clock has run by `now`. */
export const activeMinutes = (issue: SlaClock & { status: { kind: ISSUE_STATUS_KIND } }, now: Date) => {
  const since = stoppedSince(issue)
  return Math.max(0, minutesBetween(issue.openedAt, now) - issue.slaStoppedMinutes - (since ? minutesBetween(since, now) : 0))
}

/** The clock's columns for an issue entering a status of `toKind` (from `fromKind`): stopping it, or adding the stop to the total. */
export const slaClockFor = (issue: SlaClock, fromKind: ISSUE_STATUS_KIND, toKind: ISSUE_STATUS_KIND, now = new Date()) => {
  if (stops(fromKind) === stops(toKind)) {
    return {}
  }
  if (stops(toKind)) {
    return { slaStoppedSince: now }
  }
  const since = stoppedSince({ ...issue, status: { kind: fromKind } })
  return { slaStoppedSince: null, slaStoppedMinutes: issue.slaStoppedMinutes + (since ? minutesBetween(since, now) : 0) }
}

/** The type's targets for the issue's priority, in minutes; null when its type has no SLA. */
export const slaTargetsOf = (issue: Pick<SlaIssue, "priority" | "type">) => {
  if (!issue.type.slaEnabled) {
    return null
  }
  const { firstResponseHours, resolutionHours } = issue.type.slaTargets[issue.priority as ISSUE_PRIORITY]
  return { firstResponse: Math.round(firstResponseHours * 60), resolution: Math.round(resolutionHours * 60) }
}

/** When a target of `targetMinutes` is (or was) due, given the clock at `now`. */
const dueAt = (issue: SlaIssue, targetMinutes: number, now: Date) =>
  new Date(now.getTime() + (targetMinutes - activeMinutes(issue, now)) * MINUTE_MS).toISOString()

/**
 * The target the issue is working towards and when it's due, for boards and lists: its first
 * response, then its resolution. Null when its type has no SLA, and once it's Done. Past `dueAt`
 * and not `paused`, it's breached.
 */
export const slaOf = (issue: SlaIssue, now = new Date()) => {
  const targets = slaTargetsOf(issue)
  if (!targets || issue.status.kind === ISSUE_STATUS_KIND.DONE) {
    return null
  }
  const target = issue.firstResponseMinutes === null ? ISSUE_SLA_TARGET.FIRST_RESPONSE : ISSUE_SLA_TARGET.RESOLUTION
  const minutes = target === ISSUE_SLA_TARGET.FIRST_RESPONSE ? targets.firstResponse : targets.resolution
  return { target, dueAt: dueAt(issue, minutes, now), paused: issue.status.kind === ISSUE_STATUS_KIND.WAITING }
}

/** Where the issue stands against both targets, for its page; null when its type has no SLA. */
export const slaDetailOf = (issue: SlaIssue, now = new Date()) => {
  const targets = slaTargetsOf(issue)
  if (!targets) {
    return null
  }
  // the current stop counts as a pause in Waiting, not once it's Done
  const since = issue.status.kind === ISSUE_STATUS_KIND.WAITING ? stoppedSince(issue) : null
  return {
    firstResponse: { targetMinutes: targets.firstResponse, metInMinutes: issue.firstResponseMinutes },
    resolution: {
      targetMinutes: targets.resolution,
      dueAt: dueAt(issue, targets.resolution, now),
      // once Done: how long the clock had run when it got there
      resolvedInMinutes: issue.status.kind === ISSUE_STATUS_KIND.DONE ? activeMinutes(issue, now) : null,
    },
    pausedMinutes: issue.slaStoppedMinutes + (since ? minutesBetween(since, now) : 0),
  }
}

/**
 * The clock's minutes at a first response, or `{}` if this message isn't one: the issue has had its
 * first response already, or the message doesn't count. On a type with a requester, a reply counts
 * (not an internal note); on an internal type, any message from someone other than whoever opened it.
 */
export const firstResponseFor = (
  issue: SlaClock & Pick<IssueSchema, "firstResponseMinutes" | "creatorId"> & { status: { kind: ISSUE_STATUS_KIND }, type: { hasRequester: boolean } },
  message: { authorId: number, internal: boolean },
  now = new Date(),
) => {
  if (issue.firstResponseMinutes !== null) {
    return {}
  }
  const counts = issue.type.hasRequester ? !message.internal : message.authorId !== issue.creatorId
  return counts ? { firstResponseMinutes: activeMinutes(issue, now) } : {}
}
