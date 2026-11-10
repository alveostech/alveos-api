export enum ASSISTANT_FILE_STATUS {
  /** Created, waiting for its upload. */
  PENDING = "PENDING",
  /** A recording uploaded and being transcribed: it can't go with a question yet. */
  TRANSCRIBING = "TRANSCRIBING",
  /** Can go with a question. */
  READY = "READY",
  /** A recording whose transcription failed (why: its transcription's failure). */
  FAILED = "FAILED",
}

/** Where a question of a saved conversation stands: ANSWERING while Alvy writes, then how it ended. */
export enum ASSISTANT_EXCHANGE_STATUS {
  ANSWERING = "ANSWERING",
  ANSWERED = "ANSWERED",
  FAILED = "FAILED",
}

/** An issue key an answer may name, so the app can link it. */
export type AssistantIssueLink = { key: string, issueId: number }

/** A knowledge base item an answer could draw on, with its passages; `number` is how the answer cites it. */
export type AssistantKnowledgeSource = {
  number: number
  id: number
  type: "ARTICLE" | "DOCUMENT" | "WEBSITE"
  title: string
  departmentId: number | null
  /** Missing on sources stored before project spaces. */
  projectId?: number | null
  folderId: number | null
  url: string | null
  snippets: { headingPath: string | null, text: string }[]
}

/** What an action draws on, as Alvy tells it: a file of the conversation and, in a recording, the moment. */
export type AssistantActionEvidence = {
  fileId: number
  /** Seconds into a recording. */
  at: number | null
  /** The words of the file that justify it. */
  quote: string | null
}

/** What Alvy proposes to do; it only happens once the person confirms. */
export enum ASSISTANT_ACTION_TYPE {
  CREATE_ISSUE = "CREATE_ISSUE",
  UPDATE_ISSUE = "UPDATE_ISSUE",
  CREATE_ARTICLE_DRAFT = "CREATE_ARTICLE_DRAFT",
  UPDATE_ARTICLE = "UPDATE_ARTICLE",
  SAVE_FILE_TO_KNOWLEDGE = "SAVE_FILE_TO_KNOWLEDGE",
}

export enum ASSISTANT_ACTION_STATUS {
  PROPOSED = "PROPOSED",
  DONE = "DONE",
  /** Confirmed, but refused when run (permissions, a row gone meanwhile): `error` says why. */
  FAILED = "FAILED",
  DISMISSED = "DISMISSED",
}

/** What a done action made or changed, for the link the app shows. */
export type AssistantActionOutcome =
  | { kind: "issue", issueId: number, key: string }
  | { kind: "knowledgeItem", itemId: number, departmentId: number | null, projectId?: number | null, folderId: number | null, title: string }

/** A property of an issue an UPDATE_ISSUE action changes, with its value before and after (names, not ids). */
export type AssistantIssueChange = {
  field: "status" | "priority" | "assignee" | "due" | "labels"
  from: string | null
  to: string | null
}

/**
 * What the app shows of an action before it's confirmed, as data it labels itself: each type fills
 * its own fields. Names, not ids, as they were when it was proposed.
 */
export type AssistantActionPreview = {
  /** CREATE_ISSUE: the department it goes in. */
  department?: string
  /** CREATE_ISSUE: the project it goes in, if any. */
  project?: string | null
  /** Knowledge actions: the space's name (the organization's or a department's). */
  space?: string
  issueType?: string
  /** UPDATE_ISSUE: the issue's key. */
  key?: string
  title?: string
  description?: string
  /** CREATE_ARTICLE_DRAFT and UPDATE_ARTICLE: the article's (new) Markdown. */
  content?: string
  priority?: string
  assignee?: string | null
  due?: string | null
  labels?: string[]
  changes?: AssistantIssueChange[]
  /** UPDATE_ARTICLE: the article as it is, to show what changes. */
  before?: { title: string, content: string }
  /** SAVE_FILE_TO_KNOWLEDGE */
  fileName?: string
}
