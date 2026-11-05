import { DOCUMENT_MIME_TYPES } from "$domains/knowledge/items"
import { ASSISTANT_FILE_STATUS } from "$types/assistant"
import { fail, ok } from "$utils/actionResult"
import { PermanentIndexError, fileText, normalizeText } from "$utils/knowledgeIndex/extractText"
import type { LlmImage } from "$utils/llm"
import S3 from "$utils/S3"
import service from "$utils/service"

export const assistantFilesBucket = S3("assistantFiles")

const assistantFilesService = service("assistantFiles")

export const ASSISTANT_IMAGE_MIME_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"]
// what Alvy can read: the documents the knowledge base takes (as text), plus images (seen by the model)
export const ASSISTANT_FILE_MIME_TYPES = [...DOCUMENT_MIME_TYPES, ...ASSISTANT_IMAGE_MIME_TYPES]
export const MAX_ASSISTANT_FILE_SIZE = 25 * 1024 * 1024
// the model refuses larger images
export const MAX_ASSISTANT_IMAGE_SIZE = 5 * 1024 * 1024
// every file of the conversation goes with each question, so follow-ups can still read them
export const MAX_CONVERSATION_FILES = 10
// a file's text past this isn't read (~25k tokens), so a few long files still fit in one prompt
const MAX_FILE_TEXT_LENGTH = 100_000

export const ASSISTANT_FILE_COLUMNS = { id: true, fileName: true, mimeType: true, size: true, status: true, creationTimestamp: true } as const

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
 * images to be seen alongside it. Only the person's own uploaded files in that organization; 404 otherwise.
 */
export const conversationFiles = async({ userId, organizationId, fileIds }: { userId: number, organizationId: number, fileIds: number[] }) => {
  const ids = [...new Set(fileIds)]
  if (ids.length === 0) {
    return ok({ section: null, images: [] as LlmImage[] })
  }
  const files = await assistantFilesService.list({
    where: { id: { in: ids }, uploaderId: userId, organizationId, status: ASSISTANT_FILE_STATUS.READY },
    orderBy: { id: "asc" },
  })
  if (files.length !== ids.length) {
    const found = new Set(files.map(({ id }) => id))
    return fail(404, `File ${ids.find(id => !found.has(id))} not found`)
  }

  const read = await Promise.all(files.map(async file => {
    const object = await assistantFilesBucket.bucket.getObject(file.s3Key)
    const bytes = await object.Body?.transformToByteArray() ?? new Uint8Array()
    return { file, bytes }
  }))

  const imageFiles = read.filter(({ file }) => ASSISTANT_IMAGE_MIME_TYPES.includes(file.mimeType))
  const images = imageFiles.map(({ file, bytes }) => ({ mediaType: file.mimeType as LlmImage["mediaType"], data: Buffer.from(bytes).toString("base64") }))
  // images are numbered as the model sees them, before the prompt
  const parts = await Promise.all(read.map(async({ file, bytes }) => ASSISTANT_IMAGE_MIME_TYPES.includes(file.mimeType)
    ? `<file id="${file.id}" name="${file.fileName}" type="image">(image ${imageFiles.findIndex(image => image.file.id === file.id) + 1} above)</file>`
    : `<file id="${file.id}" name="${file.fileName}">\n${await documentText(bytes, file.mimeType)}\n</file>`))

  return ok({ section: `# Files the person shared in this conversation (${files.length})\n${parts.join("\n\n")}`, images })
}
