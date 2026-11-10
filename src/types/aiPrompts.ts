// The system prompts the staff can replace from the dashboard: one per use of the language model
export enum AI_PROMPT_KEY {
  // Alvy, the in-app assistant
  ASSISTANT = "ASSISTANT",
  // a reply drafted for an issue's requester
  REPLY_DRAFT = "REPLY_DRAFT",
  // a knowledge article drafted from a solved issue
  ISSUE_ARTICLE_DRAFT = "ISSUE_ARTICLE_DRAFT",
  // a knowledge article drafted from a document, an image or a recording of the knowledge base
  DOCUMENT_ARTICLE_DRAFT = "DOCUMENT_ARTICLE_DRAFT",
  // a source attached to an issue, read to propose changes to it
  SOURCE_REVIEW = "SOURCE_REVIEW",
  // the speakers of a transcript, described for the uploader to name them
  TRANSCRIPTION_SPEAKERS = "TRANSCRIPTION_SPEAKERS",
  // the conversation creating an organization from files
  ORGANIZATION_CREATION = "ORGANIZATION_CREATION",
  // the conversation creating a project from files
  PROJECT_CREATION = "PROJECT_CREATION",
  // a new issue's fields read from a file
  ISSUE_FROM_FILE = "ISSUE_FROM_FILE",
  // the overview article written when an organization or a project is created
  CREATION_SUMMARY = "CREATION_SUMMARY",
}
