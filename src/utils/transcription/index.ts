import type { TranscriptionSchema } from "$schemas/TranscriptionsTable"
import { type TRANSCRIPTION_PROVIDER, TRANSCRIPTION_SOURCE, type TranscriptResult } from "$types/transcriptions"
import S3 from "$utils/S3"

/** The recording a transcriber works on. */
export type TranscriptionMedia = Pick<TranscriptionSchema, "id" | "source" | "s3Key" | "mimeType" | "durationSeconds">

/** Where a provider's job is at. */
export type TranscriptionCheck =
  | { state: "pending" }
  | { state: "done", result: TranscriptResult }
  /** For good, e.g. a recording it can't read: retrying won't help. */
  | { state: "failed", reason: string }

/**
 * A transcription provider, worked in two steps so no worker waits on a long recording: `start` hands it
 * the media and returns its job's id, then `check` is called every `pollSeconds` until the job is over.
 * Both throw `UnreadableMediaError` for a recording that can never be transcribed; anything else they
 * throw is temporary (worth retrying). `cleanup` drops what the job left at the provider, never throwing.
 */
export type Transcriber = {
  provider: TRANSCRIPTION_PROVIDER
  /** Recorded on the AI usage. */
  modelId: string
  pollSeconds: number
  start: (media: TranscriptionMedia) => Promise<string>
  check: (media: TranscriptionMedia, jobId: string) => Promise<TranscriptionCheck>
  cleanup: (media: TranscriptionMedia, jobId: string) => Promise<void>
}

/** Why a recording can't be transcribed, for good: unsupported, without audio, unreadable. */
export class UnreadableMediaError extends Error {}

// The recordings a transcriber takes: the formats Amazon Transcribe reads, plus .mov (its audio is extracted first).
// mp3, m4a, wav; mp4, mov
export const RECORDING_AUDIO_MIME_TYPES = ["audio/mpeg", "audio/mp4", "audio/wav"]
export const RECORDING_VIDEO_MIME_TYPES = ["video/mp4", "video/quicktime"]
export const RECORDING_MIME_TYPES = [...RECORDING_AUDIO_MIME_TYPES, ...RECORDING_VIDEO_MIME_TYPES]
// two hours at 320 kbps is about 290 MB
export const MAX_RECORDING_AUDIO_SIZE = 300 * 1024 * 1024
// a two-hour 720p call recording is 1-2 GB; Transcribe takes up to 2 GB
export const MAX_RECORDING_VIDEO_SIZE = 2 * 1024 * 1024 * 1024
export const MAX_RECORDING_SECONDS = 2 * 60 * 60

export const isRecording = (file: { mimeType: string }) => RECORDING_MIME_TYPES.includes(file.mimeType)

/**
 * Why a recording about to be uploaded is refused, or null: too large for its kind, or without its
 * duration (measured in the browser: the server can't) or longer than two hours. Null for other files.
 */
export const recordingRefusal = ({ mimeType, size, durationSeconds }: { mimeType: string, size: number, durationSeconds?: number }) => {
  if (!isRecording({ mimeType })) {
    return null
  }
  const audio = RECORDING_AUDIO_MIME_TYPES.includes(mimeType)
  const maxSize = audio ? MAX_RECORDING_AUDIO_SIZE : MAX_RECORDING_VIDEO_SIZE
  if (size > maxSize) {
    return `${audio ? "Audio" : "Video"} recordings can be at most ${maxSize / 1024 / 1024} MB`
  }
  if (durationSeconds === undefined) {
    return "A recording needs its durationSeconds"
  }
  if (durationSeconds > MAX_RECORDING_SECONDS) {
    return `Recordings can be at most ${MAX_RECORDING_SECONDS / 3600} hours long`
  }
  return null
}

/** The bucket each source's media is in. */
export const sourceBucket = (source: TRANSCRIPTION_SOURCE) => {
  switch (source) {
    case TRANSCRIPTION_SOURCE.ASSISTANT_FILE:
      return S3("assistantFiles")
    case TRANSCRIPTION_SOURCE.ISSUE_ATTACHMENT:
      return S3("issueAttachments")
    case TRANSCRIPTION_SOURCE.KNOWLEDGE_DOCUMENT:
      return S3("knowledgeDocuments")
    case TRANSCRIPTION_SOURCE.CREATION_DRAFT_FILE:
      return S3("creationDraftFiles")
  }
}
