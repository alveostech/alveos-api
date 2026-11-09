/** Whose recording a transcription is: it decides the bucket its media is read from and who hears when it's over. */
export enum TRANSCRIPTION_SOURCE {
  /** A recording shared with Alvy (AssistantFiles). */
  ASSISTANT_FILE = "ASSISTANT_FILE",
  /** A recording attached to an issue as a source (IssueAttachments). */
  ISSUE_ATTACHMENT = "ISSUE_ATTACHMENT",
  /** A recording uploaded to the knowledge base as a document (KnowledgeItems). */
  KNOWLEDGE_DOCUMENT = "KNOWLEDGE_DOCUMENT",
  /** A recording shared to create an organization or a project (CreationDraftFiles). */
  CREATION_DRAFT_FILE = "CREATION_DRAFT_FILE",
}

export enum TRANSCRIPTION_STATUS {
  /** Waiting for its job to start it. */
  QUEUED = "QUEUED",
  /** Started at the provider, whose job is checked until it's over. */
  PROCESSING = "PROCESSING",
  DONE = "DONE",
  FAILED = "FAILED",
}

export enum TRANSCRIPTION_FAILURE {
  /** A recording the provider can't read: unsupported format, no audio, too long. */
  UNSUPPORTED = "UNSUPPORTED",
  /** The provider didn't answer, every retry included. */
  UNAVAILABLE = "UNAVAILABLE",
  FAILED = "FAILED",
}

export enum TRANSCRIPTION_PROVIDER {
  /** Placeholder lines, for local development and tests. */
  MOCK = "MOCK",
  AWS_TRANSCRIBE = "AWS_TRANSCRIBE",
}

/** One line of a transcript: what a speaker said, from `at` (whole seconds into the recording). */
export type TranscriptLine = {
  at: number
  /** The provider's label, e.g. "spk_0": the same one for every line of that speaker. */
  speaker: string
  text: string
}

/**
 * A speaker of a transcript, for whoever uploaded it to name: who they seem to be (`hint`, e.g. "the one
 * reporting the printer jam") and a name if the transcript gives it away. Shown and read by the model as
 * `name`, else `suggestedName`, else "Speaker N".
 */
export type TranscriptSpeaker = {
  /** As on the lines, e.g. "spk_0". */
  label: string
  hint: string
  suggestedName: string | null
  /** As given by a person; null until then. */
  name: string | null
}

/** What a finished transcription produced. */
export type TranscriptResult = {
  /** e.g. "it-IT"; null when the provider didn't say. */
  language: string | null
  durationSeconds: number
  lines: TranscriptLine[]
}
