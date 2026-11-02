import { KNOWLEDGE_INDEX_PRIORITY } from "$types/knowledge"
import { queueForIndexing } from "$utils/knowledgeIndex/status"
import { CommandHandler } from "./config"

/**
 * Queues every article and document for semantic search indexing, at low priority so users' own
 * changes still go first: run it after changing the embedding model or the chunking. The running API
 * instances do the work; items whose text, model and chunking didn't change cost no Bedrock call.
 */
const reindexKnowledgeCommandHandler: CommandHandler = async() => {
  const queued = await queueForIndexing(KNOWLEDGE_INDEX_PRIORITY.LOW)
  console.log(`Queued ${queued} knowledge items for indexing`)
}

export default reindexKnowledgeCommandHandler
