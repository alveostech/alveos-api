export enum KNOWLEDGE_ITEM_TYPE {
  ARTICLE = "ARTICLE",
  DOCUMENT = "DOCUMENT",
  WEBSITE = "WEBSITE",
}

// A document is PENDING from creation until its file upload is confirmed
export enum KNOWLEDGE_DOCUMENT_STATUS {
  PENDING = "PENDING",
  READY = "READY",
}

// Semantic search index: PENDING needs (re)indexing, INDEXED has up-to-date chunks, FAILED gave up (see indexError)
export enum KNOWLEDGE_INDEX_STATUS {
  PENDING = "PENDING",
  INDEXED = "INDEXED",
  FAILED = "FAILED",
}

// The indexing worker takes HIGH items (user changes) before LOW ones (backfills, re-indexing everything)
export enum KNOWLEDGE_INDEX_PRIORITY {
  HIGH = "HIGH",
  LOW = "LOW",
}

// An article draft asked of a document: PROCESSING while the file is transcribed and read by the language model
export enum KNOWLEDGE_DRAFT_STATUS {
  PROCESSING = "PROCESSING",
  DONE = "DONE",
  FAILED = "FAILED",
}

export enum KNOWLEDGE_DRAFT_FAILURE {
  /** A file it can't read: a scanned PDF, an empty file, a recording with nothing said. */
  UNSUPPORTED = "UNSUPPORTED",
  /** The language model (or the transcription) is off or didn't answer, every retry included. */
  UNAVAILABLE = "UNAVAILABLE",
  FAILED = "FAILED",
}

// The item types the indexing worker handles today; websites come later
export const INDEXABLE_ITEM_TYPES = [KNOWLEDGE_ITEM_TYPE.ARTICLE, KNOWLEDGE_ITEM_TYPE.DOCUMENT]

// Size of the stored vectors: changing it needs a migration of KnowledgeChunks.embedding and a full re-index
export const KNOWLEDGE_EMBEDDING_DIMENSIONS = 1024
