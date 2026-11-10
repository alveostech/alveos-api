import { documentsBucket } from "./items"
import { enqueue } from "$jobs/boss"
import { knowledgeDocumentDraftsQueue } from "$jobs/knowledgeDocumentDrafts"
import { createTranscription, queueTranscription } from "$jobs/transcriptions"
import type { KnowledgeItemSchema, NewKnowledgeItemSchema } from "$schemas/KnowledgeItemsTable"
import type { TranscriptionSchema } from "$schemas/TranscriptionsTable"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { KNOWLEDGE_DOCUMENT_STATUS, KNOWLEDGE_DRAFT_FAILURE, KNOWLEDGE_DRAFT_STATUS, KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import { TRANSCRIPTION_FAILURE, TRANSCRIPTION_SOURCE, TRANSCRIPTION_STATUS } from "$types/transcriptions"
import { transaction } from "$utils/drizzle/transaction"
import { MAX_MODEL_TEXT_LENGTH, readFileForModel } from "$utils/fileForModel"
import { markForIndexing } from "$utils/knowledgeIndex/status"
import { generateJson } from "$utils/llm"
import service from "$utils/service"
import { isRecording } from "$utils/transcription"
import { AI_PROMPT_KEY } from "$types/aiPrompts"
import { promptFor } from "$utils/prompts"

const knowledgeItemsService = service("knowledgeItems")
const transcriptionsService = service("transcriptions")

/** Sends a document whose draft is PROCESSING to the language model; if the queue isn't there, the draft fails at once. */
export const queueDocumentDraft = async(itemId: number) => {
  try {
    await enqueue(knowledgeDocumentDraftsQueue, { itemId })
  } catch (error) {
    console.error(`Draft of knowledge document ${itemId} couldn't be queued`, error)
    await knowledgeItemsService.update(itemId, { draftStatus: KNOWLEDGE_DRAFT_STATUS.FAILED, draftFailure: KNOWLEDGE_DRAFT_FAILURE.FAILED })
  }
}

type DocumentFile = KnowledgeItemSchema & { s3Key: string, mimeType: string }

/**
 * Transcribes a recording: the transcription is linked in the same write as `update`, so neither the
 * index worker nor the drafts job ever finds the recording without it.
 */
const transcribeDocument = async(item: DocumentFile, update: Partial<NewKnowledgeItemSchema>) => {
  const transcription = await transaction(async() => {
    const created = await createTranscription({
      organizationId: item.organizationId,
      uploaderId: item.authorId,
      source: TRANSCRIPTION_SOURCE.KNOWLEDGE_DOCUMENT,
      s3Key: item.s3Key,
      mimeType: item.mimeType,
      durationSeconds: item.durationSeconds ?? 0,
    })
    await knowledgeItemsService.update(item.id, { ...update, transcriptionId: created.id })
    return created
  })
  await queueTranscription(transcription.id)
}

/**
 * A document's upload is confirmed: it becomes READY and, for a recording, is transcribed (for search,
 * and its draft); a draft asked of any other file is queued now.
 */
export const confirmDocument = async(item: DocumentFile) => {
  if (!isRecording(item)) {
    await knowledgeItemsService.update(item.id, { documentStatus: KNOWLEDGE_DOCUMENT_STATUS.READY })
    if (item.draftStatus === KNOWLEDGE_DRAFT_STATUS.PROCESSING) {
      await queueDocumentDraft(item.id)
    }
    return
  }
  await transcribeDocument(item, { documentStatus: KNOWLEDGE_DOCUMENT_STATUS.READY })
}

/**
 * Asks a READY document for its article draft: the first time, or again after it failed. A recording
 * whose transcription failed (or is gone) is transcribed again, and indexed again with it; one still
 * being transcribed gets its draft once it's done. Nothing for a draft already PROCESSING or written.
 */
export const requestDocumentDraft = async(item: DocumentFile) => {
  if (item.draftStatus === KNOWLEDGE_DRAFT_STATUS.PROCESSING) {
    return
  }
  const [existing] = await knowledgeItemsService.list({ where: { sourceDocumentId: item.id }, columns: { id: true }, limit: 1 })
  if (existing) {
    await knowledgeItemsService.update(item.id, { draftStatus: KNOWLEDGE_DRAFT_STATUS.DONE, draftFailure: null })
    return
  }
  const processing = { draftStatus: KNOWLEDGE_DRAFT_STATUS.PROCESSING, draftFailure: null }
  if (!isRecording(item)) {
    await knowledgeItemsService.update(item.id, processing)
    await queueDocumentDraft(item.id)
    return
  }

  const transcription = item.transcriptionId ? await transcriptionsService.get(item.transcriptionId) : null
  if (transcription?.status === TRANSCRIPTION_STATUS.DONE) {
    await knowledgeItemsService.update(item.id, processing)
    await queueDocumentDraft(item.id)
    return
  }
  if (transcription && transcription.status !== TRANSCRIPTION_STATUS.FAILED) {
    // still being transcribed: its owner queues the draft
    await knowledgeItemsService.update(item.id, processing)
    return
  }
  // the old transcription, unlinked, goes with the nightly orphans
  await transcribeDocument(item, { ...processing, ...markForIndexing() })
}

const DRAFT_FAILURE: Record<TRANSCRIPTION_FAILURE, KNOWLEDGE_DRAFT_FAILURE> = {
  [TRANSCRIPTION_FAILURE.UNSUPPORTED]: KNOWLEDGE_DRAFT_FAILURE.UNSUPPORTED,
  [TRANSCRIPTION_FAILURE.UNAVAILABLE]: KNOWLEDGE_DRAFT_FAILURE.UNAVAILABLE,
  [TRANSCRIPTION_FAILURE.FAILED]: KNOWLEDGE_DRAFT_FAILURE.FAILED,
}

/**
 * When a document's transcription is over: the document takes the duration as transcribed (the index
 * worker takes it from now on), and a draft still PROCESSING is queued, or fails as the transcription did.
 */
export const knowledgeDocumentTranscribed = async(transcription: TranscriptionSchema) => {
  const items = await knowledgeItemsService.list({ where: { transcriptionId: transcription.id }, columns: { id: true, draftStatus: true } })
  for (const item of items) {
    if (transcription.status === TRANSCRIPTION_STATUS.DONE) {
      await knowledgeItemsService.update(item.id, { durationSeconds: transcription.durationSeconds })
    }
    if (item.draftStatus !== KNOWLEDGE_DRAFT_STATUS.PROCESSING) {
      continue
    }
    if (transcription.status === TRANSCRIPTION_STATUS.DONE) {
      await queueDocumentDraft(item.id)
    } else {
      await knowledgeItemsService.update(item.id, {
        draftStatus: KNOWLEDGE_DRAFT_STATUS.FAILED,
        draftFailure: DRAFT_FAILURE[transcription.failure ?? TRANSCRIPTION_FAILURE.FAILED],
      })
    }
  }
}

/** The system prompt of an article drafted from a document, in the code: the default the staff can replace (see `promptFor`). */
export const DRAFT_SYSTEM_PROMPT = `You turn a file uploaded to a team's knowledge base into a knowledge base article: a document, an image, or a recording's transcript.
Write the article the file is good for, in Markdown with ## headings: a procedure as numbered steps, a meeting or call as its decisions and facts, a reference as organized sections.
Keep only what's worth knowing later: no small talk, no filler, nothing the file doesn't say. Leave out personal details that don't belong in a team article.
Write in the language of the file. The title names the topic or the task, as someone would search for it. Don't repeat the title as a heading.`

const DRAFT_SCHEMA = {
  type: "object",
  properties: { title: { type: "string" }, content: { type: "string" } },
  required: ["title", "content"],
  additionalProperties: false,
}

/** What a draft of a recording says while its transcript is only placeholder lines (mock): the model isn't called. */
const PLACEHOLDER_CONTENT = "_Example transcript: real transcription isn't available yet, so this recording wasn't read. Write the article from the recording._"

/**
 * Title and Markdown of the article drafted from a document. Throws `UnreadableFileError` for a file the
 * model can never read and `LlmUnavailableError` when it doesn't answer (worth retrying).
 */
export const draftOf = async(document: DocumentFile) => {
  const read = await readFileForModel(document, documentsBucket.bucket)
  if ("placeholder" in read) {
    return { title: document.title, content: PLACEHOLDER_CONTENT }
  }
  const draft = await generateJson<{ title: string, content: string }>({
    system: await promptFor(AI_PROMPT_KEY.DOCUMENT_ARTICLE_DRAFT, document.organizationId, DRAFT_SYSTEM_PROMPT),
    prompt: "text" in read
      ? `# The file: ${document.title}\n\n${read.text.slice(0, MAX_MODEL_TEXT_LENGTH)}\n\nWrite the article.`
      : `# The file: ${document.title}\n\nThe image above.\n\nWrite the article.`,
    images: "image" in read ? [read.image] : [],
    usage: { organizationId: document.organizationId, userId: document.authorId, operation: AI_USAGE_OPERATION.ARTICLE_DRAFT },
  }, DRAFT_SCHEMA)
  const title = draft.title.trim().slice(0, 255) || document.title
  const content = draft.content.trim()
  return { title, content: content || PLACEHOLDER_CONTENT }
}

/**
 * Drafts the article of a document whose draft is PROCESSING, next to it (same space and folder, by its
 * author), and marks the draft DONE. One draft per document: one already written is kept. Nothing for a
 * document gone, or whose draft isn't PROCESSING any more.
 */
export const writeDocumentDraft = async(itemId: number) => {
  const document = await knowledgeItemsService.get(itemId)
  if (document?.type !== KNOWLEDGE_ITEM_TYPE.DOCUMENT || document.draftStatus !== KNOWLEDGE_DRAFT_STATUS.PROCESSING || !document.s3Key || !document.mimeType) {
    return
  }
  const draftWritten = async() => {
    const [existing] = await knowledgeItemsService.list({ where: { sourceDocumentId: itemId }, columns: { id: true }, limit: 1 })
    return existing !== undefined
  }
  // the model's call stays out of the transaction: it can take minutes
  const draft = await draftWritten() ? null : await draftOf({ ...document, s3Key: document.s3Key, mimeType: document.mimeType })

  await transaction(async() => {
    if (draft && !await draftWritten()) {
      await knowledgeItemsService.insert({
        organizationId: document.organizationId,
        departmentId: document.departmentId,
        projectId: document.projectId,
        folderId: document.folderId,
        type: KNOWLEDGE_ITEM_TYPE.ARTICLE,
        title: draft.title,
        authorId: document.authorId,
        content: draft.content,
        isDraft: true,
        sourceDocumentId: itemId,
      })
    }
    await knowledgeItemsService.update(itemId, { draftStatus: KNOWLEDGE_DRAFT_STATUS.DONE, draftFailure: null })
  })
}
