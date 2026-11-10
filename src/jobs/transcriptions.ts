import { assistantFileTranscribed } from "$domains/assistant/files"
import { creationDraftFileTranscribed } from "$domains/creationDrafts/files"
import { issueAttachmentTranscribed } from "$domains/issues/sourceRecordings"
import { knowledgeDocumentTranscribed } from "$domains/knowledge/documentDrafts"
import type { TranscriptionSchema } from "$schemas/TranscriptionsTable"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { TRANSCRIPTION_FAILURE, TRANSCRIPTION_SOURCE, TRANSCRIPTION_STATUS } from "$types/transcriptions"
import { recordAiUsage } from "$utils/aiUsage"
import { areCreditsExhausted } from "$utils/credits"
import service from "$utils/service"
import { type Transcriber, UnreadableMediaError } from "$utils/transcription"
import { suggestSpeakers } from "$utils/transcription/speakers"
import { currentTranscriptionProvider, transcriberFor } from "$utils/transcription/transcribers"
import { type QueueJob, enqueue } from "./boss"

const transcriptionsService = service("transcriptions")

// a provider's job still running after this is given up on
const MAX_PROCESSING_MS = 6 * 60 * 60 * 1000

/**
 * What each source does once its transcription is over (DONE or FAILED), e.g. an Alvy file becomes ready.
 * Must be idempotent: it's called again when its job is retried, or when a stray job finds it over.
 */
const OWNERS: Record<TRANSCRIPTION_SOURCE, (transcription: TranscriptionSchema) => Promise<void>> = {
  [TRANSCRIPTION_SOURCE.ASSISTANT_FILE]: assistantFileTranscribed,
  [TRANSCRIPTION_SOURCE.ISSUE_ATTACHMENT]: issueAttachmentTranscribed,
  [TRANSCRIPTION_SOURCE.KNOWLEDGE_DOCUMENT]: knowledgeDocumentTranscribed,
  [TRANSCRIPTION_SOURCE.CREATION_DRAFT_FILE]: creationDraftFileTranscribed,
}

/** Saves the transcription as over, then (once, since a retry finds it over) `afterSave`, the provider's cleanup and the owner. */
const finish = async(transcription: TranscriptionSchema, transcriber: Transcriber, update: Partial<TranscriptionSchema>, afterSave?: () => void) => {
  await transcriptionsService.update(transcription.id, { ...update, finishedTimestamp: new Date() })
  afterSave?.()
  if (transcription.providerJobId) {
    await transcriber.cleanup(transcription, transcription.providerJobId)
  }
  await OWNERS[transcription.source]({ ...transcription, ...update })
}

/**
 * One step of a transcription: starts a QUEUED one at its provider, or checks a PROCESSING one, saving
 * the lines and the suggested speakers once done. Returns when to check again, if the job is still running. A temporary failure
 * throws (pg-boss retries it); on the last attempt, or for a recording it can't read, the transcription fails.
 */
export const runTranscription = async({ transcriptionId }: { transcriptionId: number }, { last }: { last: boolean }, transcriber?: Transcriber) => {
  const transcription = await transcriptionsService.get(transcriptionId)
  if (!transcription) {
    return null
  }
  if (transcription.status === TRANSCRIPTION_STATUS.DONE || transcription.status === TRANSCRIPTION_STATUS.FAILED) {
    await OWNERS[transcription.source](transcription)
    return null
  }
  const provider = transcriber ?? transcriberFor(transcription.provider)

  try {
    if (transcription.status === TRANSCRIPTION_STATUS.QUEUED) {
      // a person asked for it: out of AI credits, it isn't started (one already running finishes)
      if (transcription.organizationId !== null && await areCreditsExhausted(transcription.organizationId)) {
        await finish(transcription, provider, { status: TRANSCRIPTION_STATUS.FAILED, failure: TRANSCRIPTION_FAILURE.UNAVAILABLE })
        return null
      }
      const providerJobId = await provider.start(transcription)
      await transcriptionsService.update(transcriptionId, { status: TRANSCRIPTION_STATUS.PROCESSING, providerJobId, startedTimestamp: new Date() })
      return { checkAfterSeconds: provider.pollSeconds }
    }

    const jobId = transcription.providerJobId ?? ""
    const check = await provider.check(transcription, jobId)
    switch (check.state) {
      case "pending": {
        const started = transcription.startedTimestamp?.getTime() ?? Date.now()
        if (Date.now() - started > MAX_PROCESSING_MS) {
          console.error(`Transcription ${transcriptionId} still running at its provider: given up on`)
          await finish(transcription, provider, { status: TRANSCRIPTION_STATUS.FAILED, failure: TRANSCRIPTION_FAILURE.FAILED })
          return null
        }
        return { checkAfterSeconds: provider.pollSeconds }
      }
      case "failed":
        console.error(`Transcription ${transcriptionId} failed at its provider: ${check.reason}`)
        await finish(transcription, provider, { status: TRANSCRIPTION_STATUS.FAILED, failure: TRANSCRIPTION_FAILURE.UNSUPPORTED })
        return null
      case "done": {
        const { language, durationSeconds, lines } = check.result
        const speakers = await suggestSpeakers(transcription, lines)
        await finish(transcription, provider, { status: TRANSCRIPTION_STATUS.DONE, language, durationSeconds, lines, speakers }, () => recordAiUsage(
          { organizationId: transcription.organizationId, creationDraftId: transcription.creationDraftId, userId: transcription.uploaderId, operation: AI_USAGE_OPERATION.TRANSCRIPTION },
          { modelId: provider.modelId, inputTokens: 0, audioSeconds: durationSeconds },
        ))
        return null
      }
    }
  } catch (error) {
    const unreadable = error instanceof UnreadableMediaError
    if (!unreadable && !last) {
      // pg-boss tries again later
      throw error
    }
    if (!unreadable) {
      console.error(`Transcription ${transcriptionId} failed`, error)
    }
    await finish(transcription, provider, {
      status: TRANSCRIPTION_STATUS.FAILED,
      failure: unreadable ? TRANSCRIPTION_FAILURE.UNSUPPORTED : TRANSCRIPTION_FAILURE.UNAVAILABLE,
    })
    return null
  }
}

export const transcriptionsQueue: QueueJob<{ transcriptionId: number }> = {
  name: "transcriptions",
  retryLimit: 3,
  // null while its organization is being created
  organizationOf: async({ transcriptionId }) => (await transcriptionsService.get(transcriptionId))?.organizationId,
  run: async(data, attempt) => {
    const next = await runTranscription(data, attempt)
    if (next) {
      await enqueue(transcriptionsQueue, data, { startAfterSeconds: next.checkAfterSeconds })
    }
  },
}

/**
 * A QUEUED transcription of a recording in a source's bucket, with the provider set by `TRANSCRIBER`;
 * `durationSeconds` is the one measured in the browser. The owner links it, then `queueTranscription`.
 */
export const createTranscription = async(input: {
  /** null for a recording of an organization being created, with its `creationDraftId` */
  organizationId: number | null
  creationDraftId?: number
  uploaderId: number | null
  source: TRANSCRIPTION_SOURCE
  s3Key: string
  mimeType: string
  durationSeconds: number
}) => transcriptionsService.insert({ ...input, provider: currentTranscriptionProvider() })

/** Sends a transcription to its job, once its owner points to it; if the queue isn't there, it fails at once (and its owner hears). */
export const queueTranscription = async(transcriptionId: number) => {
  try {
    await enqueue(transcriptionsQueue, { transcriptionId })
  } catch (error) {
    console.error(`Transcription ${transcriptionId} couldn't be queued`, error)
    const transcription = await transcriptionsService.getOrFail(transcriptionId)
    await finish(transcription, transcriberFor(transcription.provider), { status: TRANSCRIPTION_STATUS.FAILED, failure: TRANSCRIPTION_FAILURE.FAILED })
  }
}
