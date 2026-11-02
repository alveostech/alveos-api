import type { KnowledgeItemSchema } from "$schemas/KnowledgeItemsTable"
import { KNOWLEDGE_DOCUMENT_STATUS } from "$types/knowledge"
import type { SortableField } from "$utils/drizzle/CrudMixin"
import S3 from "$utils/S3"

export const documentsBucket = S3("knowledgeDocuments")

// formats the Bedrock knowledge base ingests well
export const DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/markdown",
]

export const MAX_DOCUMENT_SIZE = 25 * 1024 * 1024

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
