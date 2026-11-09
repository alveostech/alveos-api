import { TRANSCRIPTION_PROVIDER, TRANSCRIPTION_STATUS } from "$types/transcriptions"
import { PermanentIndexError, fileText, normalizeText } from "$utils/knowledgeIndex/extractText"
import type { LlmImage } from "$utils/llm"
import type S3BucketClient from "$utils/S3/S3Bucket"
import service from "$utils/service"
import { isRecording } from "$utils/transcription"
import { formatTimestamp, transcriptText } from "$utils/transcription/speakers"

const transcriptionsService = service("transcriptions")

// ~40k tokens: enough for a long call transcript or a few dozen pages
export const MAX_MODEL_TEXT_LENGTH = 160_000

/** What the model can read: the documents the knowledge base reads, as text, and screenshots or photos, as images. */
export const MODEL_DOCUMENT_MIME_TYPES = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain", "text/markdown"]
export const MODEL_IMAGE_MIME_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"]
// the model refuses larger images
export const MAX_MODEL_IMAGE_SIZE = 5 * 1024 * 1024

/** Why a file can't be read by the model, for good: retrying won't help. */
export class UnreadableFileError extends Error {}

export type FileForModel = { s3Key: string, mimeType: string, durationSeconds: number | null, transcriptionId: number | null }

/**
 * A file as the model reads it: its text, the image itself, or a recording's transcript (never
 * downloaded); `placeholder` for a mock transcript, which isn't sent to the model.
 */
export const readFileForModel = async(file: FileForModel, bucket: S3BucketClient): Promise<{ text: string } | { image: LlmImage } | { placeholder: true }> => {
  if (isRecording(file)) {
    const transcription = file.transcriptionId ? await transcriptionsService.get(file.transcriptionId) : null
    if (transcription?.status !== TRANSCRIPTION_STATUS.DONE) {
      throw new UnreadableFileError("The recording hasn't been transcribed")
    }
    if (transcription.provider === TRANSCRIPTION_PROVIDER.MOCK) {
      return { placeholder: true }
    }
    const text = transcriptText(transcription)
    if (!text) {
      throw new UnreadableFileError("Nothing is said in the recording")
    }
    return { text: `(a recording, ${formatTimestamp(file.durationSeconds ?? 0)} long: a line per \`[mm:ss] Speaker: text\`)\n\n${text}` }
  }
  const object = await bucket.getObject(file.s3Key)
  const bytes = await object.Body?.transformToByteArray()
  if (!bytes || bytes.length === 0) {
    throw new UnreadableFileError("The file is empty")
  }
  if (MODEL_IMAGE_MIME_TYPES.includes(file.mimeType)) {
    if (bytes.length > MAX_MODEL_IMAGE_SIZE) {
      throw new UnreadableFileError("The image is too large")
    }
    return { image: { mediaType: file.mimeType as LlmImage["mediaType"], data: Buffer.from(bytes).toString("base64") } }
  }
  let text: string
  try {
    text = normalizeText(await fileText(bytes, file.mimeType))
  } catch (error) {
    throw error instanceof PermanentIndexError ? new UnreadableFileError(error.message) : error
  }
  if (!text) {
    throw new UnreadableFileError("The file has no text")
  }
  return { text }
}
