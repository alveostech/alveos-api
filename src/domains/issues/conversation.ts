import { DOCUMENT_MIME_TYPES } from "$domains/knowledge/items"
import S3 from "$utils/S3"
import { RECORDING_MIME_TYPES } from "$utils/transcription"

export const attachmentsBucket = S3("issueAttachments")

// what a message can carry: the documents the knowledge base takes, screenshots, and recordings (transcribed as sources)
export const ATTACHMENT_MIME_TYPES = [...DOCUMENT_MIME_TYPES, "image/png", "image/jpeg", "image/gif", "image/webp", ...RECORDING_MIME_TYPES]
// recordings have their own limits (recordingRefusal)
export const MAX_ATTACHMENT_SIZE = 25 * 1024 * 1024
export const MAX_MESSAGE_ATTACHMENTS = 10
export const MAX_MESSAGE_MENTIONS = 50

const PERSON_COLUMNS = { id: true, name: true, avatarColor: true } as const
export const ATTACHMENT_COLUMNS = { id: true, fileName: true, mimeType: true, size: true, durationSeconds: true, creationTimestamp: true } as const

/** What a message shows besides its own fields, resolved in the same query. */
export const MESSAGE_WITH = {
  author: { columns: PERSON_COLUMNS },
  attachments: { columns: ATTACHMENT_COLUMNS, orderBy: { id: "asc" } },
} as const

/** The first words of a message, for a list that points to it (e.g. Mentions). */
export const excerptOf = (body: string, length = 200) => {
  const text = body.replace(/\s+/g, " ").trim()
  return text.length > length ? `${text.slice(0, length - 1)}…` : text
}
