import { and, eq, lt, notExists } from "drizzle-orm"
import { assistantFilesTable, creationDraftFilesTable, issueAttachmentsTable, knowledgeItemsTable, transcriptionsTable } from "$schemas"
import { TRANSCRIPTION_STATUS } from "$types/transcriptions"
import { drizzle } from "$utils/drizzle/instance"
import service from "$utils/service"
import { transcriberFor } from "$utils/transcription/transcribers"
import type { ScheduledJob } from "./boss"

const transcriptionsService = service("transcriptions")

// a transcription is linked in the same transaction it's made in: older than this and unlinked, it's an orphan
const ORPHAN_AFTER_MS = 60 * 60 * 1000

/**
 * Deletes the transcriptions no file points to any more (their Alvy conversation, their issue, their knowledge document or their creation draft deleted),
 * dropping first what a running one left at its provider. Resolves to how many were deleted.
 */
export const deleteOrphanTranscriptions = async(now = new Date()) => {
  const orphans = await drizzle.select().from(transcriptionsTable).where(and(
    lt(transcriptionsTable.creationTimestamp, new Date(now.getTime() - ORPHAN_AFTER_MS)),
    notExists(drizzle.select().from(assistantFilesTable).where(eq(assistantFilesTable.transcriptionId, transcriptionsTable.id))),
    notExists(drizzle.select().from(issueAttachmentsTable).where(eq(issueAttachmentsTable.transcriptionId, transcriptionsTable.id))),
    notExists(drizzle.select().from(knowledgeItemsTable).where(eq(knowledgeItemsTable.transcriptionId, transcriptionsTable.id))),
    notExists(drizzle.select().from(creationDraftFilesTable).where(eq(creationDraftFilesTable.transcriptionId, transcriptionsTable.id))),
  ))
  for (const orphan of orphans) {
    // a finished one was cleaned up when it finished
    if (orphan.status === TRANSCRIPTION_STATUS.PROCESSING && orphan.providerJobId) {
      await transcriberFor(orphan.provider).cleanup(orphan, orphan.providerJobId)
    }
  }
  await transcriptionsService.delete(orphans.map(({ id }) => id))
  return orphans.length
}

/** Nightly, once the day's work is done. */
export const orphanTranscriptionsJob: ScheduledJob = {
  name: "orphan-transcriptions",
  cron: "45 3 * * *",
  run: async() => {
    await deleteOrphanTranscriptions()
  },
}
