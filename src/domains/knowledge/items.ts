import type { KnowledgeItemSchema } from "$schemas/KnowledgeItemsTable"
import { KNOWLEDGE_DOCUMENT_STATUS } from "$types/knowledge"
import type { SortableField } from "$utils/drizzle/CrudMixin"
import { MAX_MODEL_IMAGE_SIZE, MODEL_IMAGE_MIME_TYPES } from "$utils/fileForModel"
import S3 from "$utils/S3"
import { MAX_RECORDING_VIDEO_SIZE, RECORDING_MIME_TYPES, recordingRefusal } from "$utils/transcription"

export const documentsBucket = S3("knowledgeDocuments")

// formats the Bedrock knowledge base ingests well
export const DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/markdown",
]

export const MAX_DOCUMENT_SIZE = 25 * 1024 * 1024

/** What the knowledge base stores as a document: text documents, images (not searchable) and recordings (searchable by their transcript). */
export const KNOWLEDGE_DOCUMENT_MIME_TYPES = [...DOCUMENT_MIME_TYPES, ...MODEL_IMAGE_MIME_TYPES, ...RECORDING_MIME_TYPES]
// the largest of all: each type's own limit is checked by `documentRefusal`
export const MAX_KNOWLEDGE_DOCUMENT_SIZE = MAX_RECORDING_VIDEO_SIZE

/** Why a document about to be uploaded is refused, or null: too large for its type, or a recording without its duration or too long. */
export const documentRefusal = (file: { mimeType: string, size: number, durationSeconds?: number }) => {
  if (MODEL_IMAGE_MIME_TYPES.includes(file.mimeType)) {
    return file.size > MAX_MODEL_IMAGE_SIZE ? `Images can be at most ${MAX_MODEL_IMAGE_SIZE / 1024 / 1024} MB` : null
  }
  if (DOCUMENT_MIME_TYPES.includes(file.mimeType)) {
    return file.size > MAX_DOCUMENT_SIZE ? `Documents can be at most ${MAX_DOCUMENT_SIZE / 1024 / 1024} MB` : null
  }
  return recordingRefusal(file)
}

/** Relational `where` leaving out documents whose upload was never confirmed. */
export const listedItemsWhere = {
  OR: [{ documentStatus: { isNull: true as const } }, { documentStatus: KNOWLEDGE_DOCUMENT_STATUS.READY }],
}

/**
 * Relational `where` of what readers, search and the AI see: listed items that aren't drafts. Drafts
 * only show in the listings of those who write their space.
 */
export const publishedItemsWhere = { ...listedItemsWhere, isDraft: false }

const SORTABLE_FIELDS = ["title", "type", "updateTimestamp"] as const
type KnowledgeItemsSorter = SortableField<"knowledgeItemsTable">
export const ITEMS_SORTER_ENUM = SORTABLE_FIELDS.flatMap(field => [field, `-${field}`]) as KnowledgeItemsSorter[]

/** `with` config loading an item's author as exposed by `knowledgeItemSchema`. */
export const withAuthor = { author: { columns: { id: true, name: true } } } as const

type ItemWithAuthor = KnowledgeItemSchema & { author: { id: number, name: string } | null }

/** An item row (loaded `withAuthor`) in the `knowledgeItemSchema` shape. */
export const toKnowledgeItem = <T extends ItemWithAuthor>({
  s3Key: _s3Key,
  authorId: _authorId,
  content: _content,
  transcriptionId: _transcriptionId,
  indexPriority: _indexPriority,
  indexedHash: _indexedHash,
  indexAttempts: _indexAttempts,
  nextIndexAttemptTimestamp: _nextIndexAttemptTimestamp,
  ...item
}: T) => item

/** An article row (loaded `withAuthor`) in the `knowledgeArticleSchema` shape. */
export const toKnowledgeArticle = <T extends ItemWithAuthor & { content: string }>(article: T) =>
  ({ ...toKnowledgeItem(article), content: article.content })

// ARTICLE content: at least one non-whitespace character, capped to keep rows reasonable
export const MAX_ARTICLE_CONTENT_LENGTH = 200_000

// WEBSITE url: http(s) only — the frontend opens it, so `javascript:` & co. must never be stored
export const WEBSITE_URL_PATTERN = "^https?://\\S+$"
export const MAX_WEBSITE_URL_LENGTH = 2048
