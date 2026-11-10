import { writeDocumentDraft } from "$domains/knowledge/documentDrafts"
import { KNOWLEDGE_DRAFT_FAILURE, KNOWLEDGE_DRAFT_STATUS } from "$types/knowledge"
import { UnreadableFileError } from "$utils/fileForModel"
import { LlmUnavailableError, llmEnabled } from "$utils/llm"
import service from "$utils/service"
import type { QueueJob } from "./boss"

const knowledgeItemsService = service("knowledgeItems")

/**
 * Has the language model draft the article of a document whose draft is PROCESSING. The model not
 * answering is retried (unless it's turned off); on the last attempt, or for a file it can't read, the draft fails.
 */
export const draftKnowledgeDocument = async({ itemId }: { itemId: number }, { last }: { last: boolean }) => {
  try {
    await writeDocumentDraft(itemId)
  } catch (error) {
    if (error instanceof LlmUnavailableError && llmEnabled && !last) {
      // pg-boss tries again later
      throw error
    }
    if (!(error instanceof UnreadableFileError) && !(error instanceof LlmUnavailableError)) {
      console.error(`Draft of knowledge document ${itemId} failed`, error)
    }
    const draftFailure = error instanceof LlmUnavailableError
      ? KNOWLEDGE_DRAFT_FAILURE.UNAVAILABLE
      : error instanceof UnreadableFileError ? KNOWLEDGE_DRAFT_FAILURE.UNSUPPORTED : KNOWLEDGE_DRAFT_FAILURE.FAILED
    await knowledgeItemsService.update(itemId, { draftStatus: KNOWLEDGE_DRAFT_STATUS.FAILED, draftFailure })
  }
}

export const knowledgeDocumentDraftsQueue: QueueJob<{ itemId: number }> = {
  name: "knowledge-document-drafts",
  retryLimit: 3,
  run: draftKnowledgeDocument,
  organizationOf: async({ itemId }) => (await knowledgeItemsService.get(itemId))?.organizationId,
}
