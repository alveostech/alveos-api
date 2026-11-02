// What an AI call was for: a metered unit of the organization's AI usage
export enum AI_USAGE_OPERATION {
  // embedding articles and documents for search (the worker, no user)
  KNOWLEDGE_INDEXING = "KNOWLEDGE_INDEXING",
  // embedding a question or an issue to search the knowledge base
  KNOWLEDGE_SEARCH = "KNOWLEDGE_SEARCH",
  // embedding issues for similar issues and recurring problems (the worker, no user)
  ISSUE_INDEXING = "ISSUE_INDEXING",
  // embedding an issue being written, to look for duplicates
  ISSUE_SEARCH = "ISSUE_SEARCH",
}
