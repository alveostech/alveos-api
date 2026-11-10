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
  // a source attached to an issue, read by the language model to propose changes
  SOURCE_REVIEW = "SOURCE_REVIEW",
  // a question to the in-app assistant
  ASSISTANT = "ASSISTANT",
  // a reply drafted for an issue's requester
  REPLY_DRAFT = "REPLY_DRAFT",
  // a knowledge article drafted from a solved issue, or from a document of the knowledge base
  ARTICLE_DRAFT = "ARTICLE_DRAFT",
  // a recording transcribed (metered in audioSeconds), and the language model naming its speakers (in tokens)
  TRANSCRIPTION = "TRANSCRIPTION",
  // creating an organization or a project from files: the conversation, and the summary article written on confirm;
  // and a new issue's fields read from a file
  CREATION_DRAFT = "CREATION_DRAFT",
  // a system prompt tried by the staff from the dashboard: internal cost, never the organization's
  PROMPT_PREVIEW = "PROMPT_PREVIEW",
}
