import { inArray, sql, type SQL } from "drizzle-orm"
import { knowledgeItemsTable } from "$schemas"
import { db } from "$utils/drizzle"
import { INDEXABLE_ITEM_TYPES, KNOWLEDGE_INDEX_PRIORITY, KNOWLEDGE_INDEX_STATUS } from "$types/knowledge"

/**
 * The columns that queue an item for (re)indexing: spread them into the same write as the change, so
 * the worker picks it up and the request never waits for Bedrock. Starts a fresh round of attempts;
 * the last good chunks stay searchable until the new ones replace them.
 */
export const markForIndexing = (priority = KNOWLEDGE_INDEX_PRIORITY.HIGH) => ({
  indexStatus: KNOWLEDGE_INDEX_STATUS.PENDING,
  indexPriority: priority,
  indexAttempts: 0,
  nextIndexAttemptTimestamp: null,
})

/**
 * Queues the indexable items matching `where` (all of them without it) with no change of their own:
 * a manual re-index, or a backfill after the model or chunking changed. Their "last edited" time
 * stays as it is. Resolves to how many were queued.
 */
export const queueForIndexing = async(priority: KNOWLEDGE_INDEX_PRIORITY, where?: SQL) => {
  const queued = await db()
    .update(knowledgeItemsTable)
    .set({ ...markForIndexing(priority), updateTimestamp: sql`${knowledgeItemsTable.updateTimestamp}` })
    .where(where ?? inArray(knowledgeItemsTable.type, INDEXABLE_ITEM_TYPES))
    .returning({ id: knowledgeItemsTable.id })
  return queued.length
}
