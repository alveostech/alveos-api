import { and, asc, eq, exists, getColumns, inArray, isNotNull, isNull, lte, or, sql } from "drizzle-orm"
import { knowledgeChunksTable, knowledgeItemsTable, type KnowledgeItemSchema, transcriptionsTable } from "$schemas"
import { db, transaction } from "$utils/drizzle"
import { INDEXABLE_ITEM_TYPES, KNOWLEDGE_DOCUMENT_STATUS, KNOWLEDGE_INDEX_STATUS } from "$types/knowledge"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { recordAiUsage } from "$utils/aiUsage"
import { notInSuspendedOrganization } from "$utils/organizationSuspension"
import { CHUNKING_VERSION, chunkText } from "./chunk"
import { embeddingProvider } from "./embeddings"
import { PermanentIndexError, extractText, hashText } from "./extractText"

const POLL_INTERVAL_MS = 5_000
// items claimed per poll; a full batch polls again right away
const BATCH_SIZE = 5
// a claimed item is left alone this long: if its instance dies mid-job, another one takes it after
const LEASE_MS = 10 * 60 * 1000
// delay before attempt 2, 3, 4, 5; the 5th failure gives up
const RETRY_DELAYS_MS = [60_000, 10 * 60_000, 60 * 60_000, 60 * 60_000]
const MAX_ATTEMPTS = RETRY_DELAYS_MS.length + 1

const table = knowledgeItemsTable

// Status writes keep updateTimestamp as it is: it's the item's "last edited" and the worker's edit check
const keepUpdateTimestamp = { updateTimestamp: sql`${table.updateTimestamp}` }

type ClaimedItem = KnowledgeItemSchema & {
  /** updateTimestamp as Postgres text: exact to the microsecond, unlike a JS Date */
  claimedVersion: string
}

/**
 * Takes up to `limit` items due for indexing, user changes first then oldest first: counts the attempt
 * and leases them. Rows another instance is claiming are skipped, so each item goes to one worker.
 */
const claimItems = async(limit: number): Promise<ClaimedItem[]> => {
  const now = new Date()
  const due = db()
    .select({ id: table.id })
    .from(table)
    .where(and(
      eq(table.indexStatus, KNOWLEDGE_INDEX_STATUS.PENDING),
      inArray(table.type, INDEXABLE_ITEM_TYPES),
      // documents only once their upload is confirmed
      or(isNull(table.documentStatus), eq(table.documentStatus, KNOWLEDGE_DOCUMENT_STATUS.READY)),
      // recordings only once their transcription is over (a deleted one can't be waited for)
      or(
        isNull(table.transcriptionId),
        exists(db().select({ id: transcriptionsTable.id }).from(transcriptionsTable).where(and(
          eq(transcriptionsTable.id, table.transcriptionId),
          isNotNull(transcriptionsTable.finishedTimestamp),
        ))),
      ),
      or(isNull(table.nextIndexAttemptTimestamp), lte(table.nextIndexAttemptTimestamp, now)),
      // a blocked organization spends no AI: its items wait, still pending, until it's unblocked
      notInSuspendedOrganization(table.organizationId),
    ))
    .orderBy(asc(table.indexPriority), asc(table.updateTimestamp))
    .limit(limit)
    .for("update", { skipLocked: true })

  return db()
    .update(table)
    .set({
      indexAttempts: sql`${table.indexAttempts} + 1`,
      nextIndexAttemptTimestamp: new Date(now.getTime() + LEASE_MS),
      ...keepUpdateTimestamp,
    })
    .where(inArray(table.id, due))
    .returning({ ...getColumns(table), claimedVersion: sql<string>`${table.updateTimestamp}::text` })
}

/** The item, if it wasn't edited (or deleted) since it was claimed. */
const unchangedSinceClaim = (item: ClaimedItem) =>
  and(eq(table.id, item.id), sql`${table.updateTimestamp} = ${item.claimedVersion}::timestamptz`)

const markIndexed = async(item: ClaimedItem, hash: string | null, chunks: typeof knowledgeChunksTable.$inferInsert[] | null) =>
  transaction(async() => {
    // locks the row: an edit committing now waits, then finds the new chunks and marks the item PENDING again
    const [current] = await db().select({ id: table.id }).from(table).where(unchangedSinceClaim(item)).for("update")
    if (!current) {
      // edited meanwhile: the edit queued it again, so the next pass indexes the latest version
      // (deleted: the row and its chunks are gone, nothing to do)
      await db().update(table).set({ nextIndexAttemptTimestamp: null, ...keepUpdateTimestamp })
        .where(and(eq(table.id, item.id), eq(table.indexStatus, KNOWLEDGE_INDEX_STATUS.PENDING)))
      return
    }

    // null: the text didn't change, the chunks already match it
    if (chunks) {
      await db().delete(knowledgeChunksTable).where(eq(knowledgeChunksTable.itemId, item.id))
      if (chunks.length > 0) {
        await db().insert(knowledgeChunksTable).values(chunks)
      }
    }
    await db().update(table).set({
      indexStatus: KNOWLEDGE_INDEX_STATUS.INDEXED,
      indexedHash: hash,
      indexedTimestamp: new Date(),
      indexAttempts: 0,
      indexError: null,
      nextIndexAttemptTimestamp: null,
      ...keepUpdateTimestamp,
    }).where(eq(table.id, item.id))
  })

/**
 * A failure: retried later with a growing delay, or FAILED for good when retrying can't help or after
 * `MAX_ATTEMPTS`. The last good chunks stay searchable either way. Skipped if the item was edited meanwhile.
 */
const markFailed = async(item: ClaimedItem, error: unknown) => {
  const permanent = error instanceof PermanentIndexError
  if (!permanent) {
    console.error(`Knowledge item ${item.id}: indexing attempt ${item.indexAttempts} failed`, error)
  }

  const giveUp = permanent || item.indexAttempts >= MAX_ATTEMPTS
  // indexError is shown to users: only our own messages, never a raw AWS/S3 error
  const reason = permanent ? error.message : "Indexing kept failing; it will be retried when the item changes"
  const retryDelay = RETRY_DELAYS_MS[item.indexAttempts - 1] ?? RETRY_DELAYS_MS.at(-1) ?? 0

  await db().update(table).set(giveUp
    ? { indexStatus: KNOWLEDGE_INDEX_STATUS.FAILED, indexError: reason, nextIndexAttemptTimestamp: null, ...keepUpdateTimestamp }
    : { nextIndexAttemptTimestamp: new Date(Date.now() + retryDelay), ...keepUpdateTimestamp })
    .where(unchangedSinceClaim(item))
}

/** Extracts, chunks, embeds and saves one claimed item. */
export const indexItem = async(item: ClaimedItem) => {
  try {
    const text = await extractText(item)
    // nothing to index (an image): no chunks, found by its title only
    if (!text) {
      await markIndexed(item, null, [])
      return
    }
    const hash = hashText(text, `${embeddingProvider.modelId}:${CHUNKING_VERSION}`)
    if (hash === item.indexedHash) {
      await markIndexed(item, hash, null)
      return
    }

    const chunks = chunkText(text)
    const { vectors, tokens } = await embeddingProvider.embed(chunks.map(({ embeddedText }) => embeddedText))
    recordAiUsage(
      { organizationId: item.organizationId, userId: null, operation: AI_USAGE_OPERATION.KNOWLEDGE_INDEXING },
      { modelId: embeddingProvider.modelId, inputTokens: tokens },
    )
    await markIndexed(item, hash, chunks.map((chunk, i) => ({
      itemId: item.id,
      organizationId: item.organizationId,
      departmentId: item.departmentId,
      projectId: item.projectId,
      position: chunk.position,
      headingPath: chunk.headingPath,
      text: chunk.text,
      embedding: vectors[i] ?? [],
      modelId: embeddingProvider.modelId,
    })))
  } catch (error) {
    await markFailed(item, error)
  }
}

/** Claims and indexes one batch, one item at a time. Resolves to how many items it took. */
export const indexPendingItems = async(limit = BATCH_SIZE) => {
  const items = await claimItems(limit)
  for (const item of items) {
    await indexItem(item)
  }
  return items.length
}

/**
 * Polls for PENDING items every few seconds, inside the API process (every instance runs it). A
 * failed poll is logged and retried at the next one; the loop never keeps the process alive.
 */
export const startKnowledgeIndexing = () => {
  const poll = async() => {
    let claimed = 0
    try {
      claimed = await indexPendingItems()
    } catch (error) {
      console.error("Knowledge indexing poll failed", error)
    }
    setTimeout(() => void poll(), claimed === BATCH_SIZE ? 0 : POLL_INTERVAL_MS).unref()
  }
  void poll()
}
