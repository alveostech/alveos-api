import type { ISSUE_PRIORITY } from "./issues"

export enum ISSUE_SOURCE_STATUS {
  /** Uploaded, waiting for (or in) its review by the language model. */
  PROCESSING = "PROCESSING",
  /** Reviewed: its proposed changes wait for someone to accept them. */
  TO_REVIEW = "TO_REVIEW",
  /** Its accepted changes were applied to the issue. */
  PROCESSED = "PROCESSED",
  FAILED = "FAILED",
}

export enum ISSUE_SOURCE_FAILURE {
  /** A file it can't read: a scanned PDF, an empty or unsupported file. */
  UNSUPPORTED = "UNSUPPORTED",
  /** The language model is off or didn't answer, every retry included. */
  UNAVAILABLE = "UNAVAILABLE",
  FAILED = "FAILED",
}

/**
 * A change a source's review proposes, as the model's answer was checked against the issue. The same
 * shape comes back to apply it, maybe edited by the reviewer.
 */
export type SourceChange = { id: number } & (
  | { kind: "note", body: string }
  /** `value` holds the option names of a select field, `optionIds` the options themselves. */
  | { kind: "field", fieldId: number, name: string, from: string | null, value: string, optionIds: number[] }
  | { kind: "checklistItem", text: string, assigneeId: number | null, due: string | null, reminder: boolean }
  | { kind: "status", statusId: number }
  | { kind: "assignee", assigneeId: number }
  | { kind: "priority", priority: ISSUE_PRIORITY }
  /** A separate problem: an issue of its own, in the same department and of the same type. */
  | { kind: "newIssue", title: string }
)

export type SourceChangeKind = SourceChange["kind"]

/** What the language model made of a source. */
export type SourceReview = {
  summary: string
  /** Short verbatim quotes from the source that back the changes. */
  highlights: string[]
  changes: SourceChange[]
}

/** A reviewer's call on a proposed change, saved for later: `change` as they edited it. */
export type SourceDecision = { change: SourceChange, accepted: boolean }
