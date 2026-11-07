import { DOCUMENT_MIME_TYPES } from "$domains/knowledge/items"
import type { AssistantFileSchema } from "$schemas/AssistantFilesTable"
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
// every file of the conversation is listed with each question, so follow-ups can still read them
export const MAX_CONVERSATION_FILES = 10
// read_shared_file gives a file's text this much at a time (~10k tokens), as read_knowledge_item does
export const MAX_FILE_READ_CHARS = 40_000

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

/** Why a recording's content is unknown (still being transcribed, failed, or only mock placeholder lines), or null once it can be read. */
const recordingUnreadable = (status: ASSISTANT_FILE_STATUS, transcription: Pick<TranscriptionSchema, "provider"> | null) => {
  if (status === ASSISTANT_FILE_STATUS.TRANSCRIBING) {
    return "it's still being transcribed, so what it says isn't known yet: tell the person, and make nothing up from it. They'll see when it's ready and can ask again"
  }
  if (status === ASSISTANT_FILE_STATUS.FAILED) {
    return "it couldn't be transcribed, so what it says is unknown: tell the person, and make nothing up from it"
  }
  if (!transcription || transcription.provider === TRANSCRIPTION_PROVIDER.MOCK) {
    return "its transcription isn't available yet, so what it says is unknown: don't make anything up from it"
  }
  return null
}

type ListedFile = AssistantFileSchema & { transcription: Pick<TranscriptionSchema, "provider" | "lines" | "speakers"> | null }

/** The person's own files of the conversation, ready or not (not a pending upload); 404 when one isn't. */
const listConversationFiles = async({ userId, organizationId, fileIds }: { userId: number, organizationId: number, fileIds: number[] }) => {
  const ids = [...new Set(fileIds)]
  if (ids.length === 0) {
    return ok([] as ListedFile[])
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
  return ok(files as ListedFile[])
}

/** How a file is listed in the prompt: what it is, without its content (read_shared_file reads it). */
const fileLine = (file: ListedFile, imageNumber: number) => {
  const head = `- file ${file.id} "${file.fileName}"`
  if (ASSISTANT_IMAGE_MIME_TYPES.includes(file.mimeType)) {
    return `${head}: image ${imageNumber} above`
  }
  if (isRecording(file)) {
    const unreadable = recordingUnreadable(file.status, file.transcription)
    return `${head}: recording, ${formatTimestamp(file.durationSeconds ?? 0)}${unreadable ? ` (${unreadable})` : ", transcribed"}`
  }
  return `${head}: document (${file.mimeType})`
}

/**
 * The files of a conversation as the model gets them with each question: a list of what they are (their
 * content is read with read_shared_file, only when needed), and images to be seen. Only the person's own
 * uploaded files in that organization; 404 otherwise.
 */
export const conversationFiles = async(input: { userId: number, organizationId: number, fileIds: number[] }) => {
  const listed = await listConversationFiles(input)
  if (listed.error) {
    return listed
  }
  const files = listed.data
  if (files.length === 0) {
    return ok({ section: null, images: [] as LlmImage[] })
  }
  const imageFiles = files.filter(file => ASSISTANT_IMAGE_MIME_TYPES.includes(file.mimeType))
  // images are seen with the prompt, numbered in this order
  const images = await Promise.all(imageFiles.map(async file => {
    const object = await assistantFilesBucket.bucket.getObject(file.s3Key)
    const bytes = await object.Body?.transformToByteArray() ?? new Uint8Array()
    return { mediaType: file.mimeType as LlmImage["mediaType"], data: Buffer.from(bytes).toString("base64") }
  }))
  const lines = files.map(file => fileLine(file, imageFiles.indexOf(file) + 1))
  return ok({
    section: `# Files the person shared in this conversation (${files.length})\nRead a document or a recording's transcript with read_shared_file when the question needs it.\n${lines.join("\n")}`,
    images,
  })
}

/** A document's whole text, or why it can't be read. */
const documentText = async(bytes: Uint8Array, mimeType: string) => {
  try {
    return normalizeText(await fileText(bytes, mimeType)) || null
  } catch (error) {
    if (error instanceof PermanentIndexError) {
      return { unreadable: error.message }
    }
    throw error
  }
}

/**
 * The text of one of the conversation's files, `MAX_FILE_READ_CHARS` at a time from `offset`: a document's
 * text, or a recording's transcript as "[mm:ss] Speaker: text". Images aren't read here (they're seen with
 * the prompt). 404 for a file that isn't one of `fileIds`, the person's own.
 */
export const readConversationFile = async({ userId, organizationId, fileIds, fileId, offset = 0 }: {
  userId: number
  organizationId: number
  fileIds: number[]
  fileId: number
  offset?: number
}) => {
  if (!fileIds.includes(fileId)) {
    return fail(404, `File ${fileId} isn't one of the conversation's`)
  }
  const listed = await listConversationFiles({ userId, organizationId, fileIds: [fileId] })
  if (listed.error) {
    return listed
  }
  const [file] = listed.data
  if (!file) {
    return fail(404, `File ${fileId} not found`)
  }
  if (ASSISTANT_IMAGE_MIME_TYPES.includes(file.mimeType)) {
    return fail(400, `File ${fileId} is an image: it's seen with the prompt`)
  }

  let text: string | null
  if (isRecording(file)) {
    const unreadable = recordingUnreadable(file.status, file.transcription)
    if (unreadable) {
      return fail(409, `The recording can't be read: ${unreadable}`)
    }
    text = file.transcription ? transcriptText(file.transcription) : null
  } else {
    const object = await assistantFilesBucket.bucket.getObject(file.s3Key)
    const read = await documentText(await object.Body?.transformToByteArray() ?? new Uint8Array(), file.mimeType)
    if (read && typeof read === "object") {
      return fail(400, `The file can't be read: ${read.unreadable}`)
    }
    text = read
  }

  const whole = text ?? ""
  const end = Math.min(offset + MAX_FILE_READ_CHARS, whole.length)
  return ok({
    fileId: file.id,
    fileName: file.fileName,
    kind: isRecording(file) ? "recording" as const : "document" as const,
    text: whole.slice(offset, end) || (isRecording(file) ? "(nothing is said in it)" : "(the file has no text)"),
    offset,
    totalLength: whole.length,
    // where the next call starts, null once the whole text was returned
    nextOffset: end < whole.length ? end : null,
  })
}
