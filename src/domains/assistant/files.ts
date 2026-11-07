import { DOCUMENT_MIME_TYPES } from "$domains/knowledge/items"
import type { TranscriptionSchema } from "$schemas/TranscriptionsTable"
import { ASSISTANT_FILE_STATUS } from "$types/assistant"
import { TRANSCRIPTION_FAILURE, TRANSCRIPTION_PROVIDER, TRANSCRIPTION_STATUS } from "$types/transcriptions"
import { fail, ok } from "$utils/actionResult"
import { PermanentIndexError, fileText, normalizeText } from "$utils/knowledgeIndex/extractText"
import type { LlmImage } from "$utils/llm"
import S3 from "$utils/S3"
import service from "$utils/service"
import { RECORDING_MIME_TYPES, isRecording } from "$utils/transcription"
import { formatTimestamp, transcriptText } from "$utils/transcription/speakers"

export const assistantFilesBucket = S3("assistantFiles")

const assistantFilesService = service("assistantFiles")

export const ASSISTANT_IMAGE_MIME_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"]
// what Alvy can read: the documents the knowledge base takes (as text), images (seen by the model) and recordings (as their transcripts)
export const ASSISTANT_FILE_MIME_TYPES = [...DOCUMENT_MIME_TYPES, ...ASSISTANT_IMAGE_MIME_TYPES, ...RECORDING_MIME_TYPES]
export const MAX_ASSISTANT_FILE_SIZE = 25 * 1024 * 1024
// the model refuses larger images
export const MAX_ASSISTANT_IMAGE_SIZE = 5 * 1024 * 1024
// every file of the conversation goes with each question, so follow-ups can still read them
export const MAX_CONVERSATION_FILES = 10
// a file's text past this isn't read (~25k tokens), so a few long files still fit in one prompt
const MAX_FILE_TEXT_LENGTH = 100_000
// ~40k tokens, as for an issue source: about two hours of a call
const MAX_TRANSCRIPT_TEXT_LENGTH = 160_000

export const ASSISTANT_FILE_COLUMNS = { id: true, fileName: true, mimeType: true, size: true, status: true, durationSeconds: true, creationTimestamp: true } as const

/**
 * When a recording's transcription is over: its files still TRANSCRIBING become READY, with the duration
 * as transcribed, or FAILED. Files already moved on are left as they are, so hearing it twice is harmless.
 */
export const assistantFileTranscribed = async(transcription: TranscriptionSchema) => {
  const files = await assistantFilesService.list({ where: { transcriptionId: transcription.id, status: ASSISTANT_FILE_STATUS.TRANSCRIBING }, columns: { id: true } })
  if (files.length === 0) {
    return
  }
  const done = transcription.status === TRANSCRIPTION_STATUS.DONE
  await assistantFilesService.update(files.map(({ id }) => id), done
    ? { status: ASSISTANT_FILE_STATUS.READY, durationSeconds: transcription.durationSeconds }
    : { status: ASSISTANT_FILE_STATUS.FAILED })
}

/**
 * The person's own files in the organization, with how each recording's transcription went: why it
 * failed, or its speakers once done. Missing ids (someone else's, deleted) are left out.
 */
export const assistantFileDetails = async({ userId, organizationId, fileIds }: { userId: number, organizationId: number, fileIds: number[] }) => {
  const files = await assistantFilesService.list({
    where: { id: { in: fileIds }, uploaderId: userId, organizationId },
    columns: ASSISTANT_FILE_COLUMNS,
    with: { transcription: { columns: { failure: true, speakers: true } } },
    orderBy: { id: "asc" },
  })
  return files.map(({ transcription, ...file }) => ({
    file,
    failure: file.status === ASSISTANT_FILE_STATUS.FAILED ? transcription?.failure ?? TRANSCRIPTION_FAILURE.FAILED : null,
    speakers: file.status === ASSISTANT_FILE_STATUS.READY ? transcription?.speakers ?? null : null,
  }))
}

/**
 * A recording as Alvy reads it: its transcript once transcribed; otherwise why its content is unknown (still
 * being transcribed, failed, or only placeholder lines from the mock), so Alvy tells the person and makes nothing up.
 */
const recordingText = (status: ASSISTANT_FILE_STATUS, transcription: Pick<TranscriptionSchema, "provider" | "lines" | "speakers"> | null) => {
  if (status === ASSISTANT_FILE_STATUS.TRANSCRIBING) {
    return "(it's still being transcribed, so what it says isn't known yet: tell the person, and make nothing up from it. "
      + "They'll see when it's ready and can ask again)"
  }
  if (status === ASSISTANT_FILE_STATUS.FAILED) {
    return "(it couldn't be transcribed, so what it says is unknown: tell the person, and make nothing up from it)"
  }
  if (!transcription || transcription.provider === TRANSCRIPTION_PROVIDER.MOCK) {
    return "(its transcription isn't available yet, so what it says is unknown: don't make anything up from it)"
  }
  const text = transcriptText(transcription)
  if (!text) {
    return "(nothing is said in it)"
  }
  return text.length > MAX_TRANSCRIPT_TEXT_LENGTH ? `${text.slice(0, MAX_TRANSCRIPT_TEXT_LENGTH)}\n\n(the rest of the recording was cut)` : text
}

/** A document's text for the prompt, or why it can't be read. */
const documentText = async(bytes: Uint8Array, mimeType: string) => {
  try {
    const text = normalizeText(await fileText(bytes, mimeType))
    if (!text) {
      return "(the file has no text)"
    }
    return text.length > MAX_FILE_TEXT_LENGTH ? `${text.slice(0, MAX_FILE_TEXT_LENGTH)}\n\n(the rest of the file was cut)` : text
  } catch (error) {
    if (error instanceof PermanentIndexError) {
      return `(the file can't be read: ${error.message})`
    }
    throw error
  }
}

/**
 * The files of a conversation as the model reads them: documents as a prompt section with their text,
 * recordings with their transcript (or why it isn't there yet), images to be seen alongside it. Only the
 * person's own uploaded files in that organization; 404 otherwise.
 */
export const conversationFiles = async({ userId, organizationId, fileIds }: { userId: number, organizationId: number, fileIds: number[] }) => {
  const ids = [...new Set(fileIds)]
  if (ids.length === 0) {
    return ok({ section: null, images: [] as LlmImage[] })
  }
  const files = await assistantFilesService.list({
    where: { id: { in: ids }, uploaderId: userId, organizationId, status: { ne: ASSISTANT_FILE_STATUS.PENDING } },
    with: { transcription: { columns: { provider: true, lines: true, speakers: true } } },
    orderBy: { id: "asc" },
  })
  if (files.length !== ids.length) {
    const found = new Set(files.map(({ id }) => id))
    return fail(404, `File ${ids.find(id => !found.has(id))} not found`)
  }

  // recordings aren't downloaded: Alvy reads their transcript
  const read = await Promise.all(files.map(async file => {
    if (isRecording(file)) {
      return { file, bytes: new Uint8Array() }
    }
    const object = await assistantFilesBucket.bucket.getObject(file.s3Key)
    const bytes = await object.Body?.transformToByteArray() ?? new Uint8Array()
    return { file, bytes }
  }))

  const imageFiles = read.filter(({ file }) => ASSISTANT_IMAGE_MIME_TYPES.includes(file.mimeType))
  const images = imageFiles.map(({ file, bytes }) => ({ mediaType: file.mimeType as LlmImage["mediaType"], data: Buffer.from(bytes).toString("base64") }))
  // images are numbered as the model sees them, before the prompt
  const parts = await Promise.all(read.map(async({ file, bytes }) => {
    if (ASSISTANT_IMAGE_MIME_TYPES.includes(file.mimeType)) {
      return `<file id="${file.id}" name="${file.fileName}" type="image">(image ${imageFiles.findIndex(image => image.file.id === file.id) + 1} above)</file>`
    }
    if (isRecording(file)) {
      const duration = formatTimestamp(file.durationSeconds ?? 0)
      return `<file id="${file.id}" name="${file.fileName}" type="recording" duration="${duration}">\n${recordingText(file.status, file.transcription)}\n</file>`
    }
    return `<file id="${file.id}" name="${file.fileName}">\n${await documentText(bytes, file.mimeType)}\n</file>`
  }))
  const recordings = files.some(isRecording)
    ? "\nRecordings are their transcript, a line per `[mm:ss] Speaker: text`; as an action's evidence, `at` is the second its line starts.\n"
    : ""

  return ok({ section: `# Files the person shared in this conversation (${files.length})\n${recordings}${parts.join("\n\n")}`, images })
}
