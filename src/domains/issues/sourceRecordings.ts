import { enqueue } from "$jobs/boss"
import { issueSourceReviewsQueue } from "$jobs/issueSourceReviews"
import type { TranscriptionSchema } from "$schemas/TranscriptionsTable"
import { ISSUE_SOURCE_FAILURE, ISSUE_SOURCE_STATUS } from "$types/issueSources"
import { TRANSCRIPTION_FAILURE, TRANSCRIPTION_STATUS } from "$types/transcriptions"
import service from "$utils/service"

const issueSourcesService = service("issueSources")
const issueAttachmentsService = service("issueAttachments")

/** Sends a PROCESSING source to its review in the background; if the queue isn't there, it fails at once. */
export const queueSourceReview = async(sourceId: number) => {
  try {
    await enqueue(issueSourceReviewsQueue, { sourceId })
  } catch (error) {
    console.error(`Issue source ${sourceId} couldn't be queued`, error)
    await issueSourcesService.update(sourceId, { status: ISSUE_SOURCE_STATUS.FAILED, failure: ISSUE_SOURCE_FAILURE.FAILED })
  }
}

const SOURCE_FAILURE: Record<TRANSCRIPTION_FAILURE, ISSUE_SOURCE_FAILURE> = {
  [TRANSCRIPTION_FAILURE.UNSUPPORTED]: ISSUE_SOURCE_FAILURE.UNSUPPORTED,
  [TRANSCRIPTION_FAILURE.UNAVAILABLE]: ISSUE_SOURCE_FAILURE.UNAVAILABLE,
  [TRANSCRIPTION_FAILURE.FAILED]: ISSUE_SOURCE_FAILURE.FAILED,
}

/**
 * When a recording's transcription is over: its attachment takes the duration as transcribed, and the
 * sources made of it that are still PROCESSING go to their review, or fail as it did. Sources already
 * reviewed or failed are left as they are.
 */
export const issueAttachmentTranscribed = async(transcription: TranscriptionSchema) => {
  if (transcription.status === TRANSCRIPTION_STATUS.DONE) {
    const attachments = await issueAttachmentsService.list({ where: { transcriptionId: transcription.id }, columns: { id: true } })
    if (attachments.length > 0) {
      await issueAttachmentsService.update(attachments.map(({ id }) => id), { durationSeconds: transcription.durationSeconds })
    }
  }
  const sources = await issueSourcesService.list({
    where: { status: ISSUE_SOURCE_STATUS.PROCESSING, attachment: { transcriptionId: transcription.id } },
    columns: { id: true },
  })
  for (const { id } of sources) {
    if (transcription.status === TRANSCRIPTION_STATUS.DONE) {
      await queueSourceReview(id)
    } else {
      await issueSourcesService.update(id, { status: ISSUE_SOURCE_STATUS.FAILED, failure: SOURCE_FAILURE[transcription.failure ?? TRANSCRIPTION_FAILURE.FAILED] })
    }
  }
}
