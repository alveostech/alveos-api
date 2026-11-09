import { deleteDraft } from "$domains/creationDrafts/discardCreationDraft"
import { CREATION_DRAFT_STATUS } from "$types/creationDrafts"
import service from "$utils/service"
import type { ScheduledJob } from "./boss"

const creationDraftsService = service("creationDrafts")

const DAY_MS = 24 * 60 * 60 * 1000
// a draft left untouched this long is given up on
export const STALE_DRAFT_DAYS = 7

/**
 * Deletes the OPEN drafts not touched in `STALE_DRAFT_DAYS` before `now`, with their files, and the
 * confirmed ones' rows (what they created stays). Resolves to how many were deleted.
 */
export const deleteStaleCreationDrafts = async(now = new Date()) => {
  const stale = await creationDraftsService.list({
    where: { updateTimestamp: { lt: new Date(now.getTime() - STALE_DRAFT_DAYS * DAY_MS) } },
    columns: { id: true, status: true },
  })
  for (const { id, status } of stale) {
    // a confirmed draft's files already went to the knowledge base
    await (status === CREATION_DRAFT_STATUS.OPEN ? deleteDraft(id) : creationDraftsService.delete(id))
  }
  return stale.length
}

/** Nightly, once the day's work is done. */
export const staleCreationDraftsJob: ScheduledJob = {
  name: "stale-creation-drafts",
  cron: "15 4 * * *",
  run: async() => {
    await deleteStaleCreationDrafts()
  },
}
