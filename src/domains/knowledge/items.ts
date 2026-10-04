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

const SORTABLE_FIELDS = ["title", "type", "updateTimestamp"] as const
type KnowledgeItemsSorter = SortableField<"knowledgeItemsTable">
export const ITEMS_SORTER_ENUM = SORTABLE_FIELDS.flatMap(field => [field, `-${field}`]) as KnowledgeItemsSorter[]

/** `with` config loading an item's author as exposed by `knowledgeItemSchema`. */
export const withAuthor = { author: { columns: { id: true, name: true } } } as const

/** An item row (loaded `withAuthor`) in the `knowledgeItemSchema` shape. */
export const toKnowledgeItem = <T extends KnowledgeItemSchema & { author: { id: number, name: string } | null }>(
  { s3Key: _s3Key, authorId: _authorId, ...item }: T,
) => item
