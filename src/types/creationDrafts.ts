import type { ISSUE_PRIORITY } from "$types/issues"

/** What a creation draft creates once confirmed. */
export enum CREATION_DRAFT_KIND {
  ORGANIZATION = "ORGANIZATION",
  PROJECT = "PROJECT",
  /** An issue filled in from one file: no conversation, one proposal of its fields. */
  ISSUE = "ISSUE",
}

export enum CREATION_DRAFT_STATUS {
  /** Being written: files and messages can still be added. */
  OPEN = "OPEN",
  /** Created: read-only from now on. */
  CONFIRMED = "CONFIRMED",
}

/** One turn of a draft's conversation: the person's message, or the model's answer to it. */
export type CreationDraftMessage = {
  role: "user" | "assistant"
  text: string
  /** user turns only: the files sent with it */
  fileIds: number[]
  at: string
}

/** A person found in the files: invited only if the creator ticks them when confirming. */
export type ProposedPerson = {
  name: string
  email: string | null
  role: "ADMIN" | "MEMBER"
  /** names of proposed departments */
  departments: string[]
}

/** A project found in the files, led by one of the proposed departments (by name). */
export type ProposedProject = {
  name: string
  description: string
  /** finished already: created COMPLETED, kept as the organization's history */
  completed: boolean
  leadDepartment: string | null
  startDate: string | null
  endDate: string | null
  /** emails of proposed people */
  members: string[]
}

export type OrganizationProposal = {
  name: string | null
  description: string
  departments: { name: string, description: string }[]
  people: ProposedPerson[]
  projects: ProposedProject[]
}

/** Ids are the organization's real departments and people, checked by the server. */
export type ProjectProposal = {
  name: string | null
  description: string
  leadDepartmentId: number | null
  startDate: string | null
  endDate: string | null
  members: { userId: number, role: "ADMIN" | "MEMBER" }[]
}

/**
 * An issue's fields as the model read them in the draft's file, for the New issue form to fill in. Ids are
 * the department's real people, and the issue type's fields and options, checked by the server.
 */
export type IssueProposal = {
  title: string | null
  description: string
  priority: ISSUE_PRIORITY | null
  /** YYYY-MM-DD */
  due: string | null
  labels: string[]
  /** only for a type with a requester */
  requesterName: string | null
  assigneeId: number | null
  /** a select field's `optionIds`, a text or date field's `value` */
  fields: { fieldId: number, value: string | null, optionIds: number[] }[]
  /** the items its checklist starts with (due: YYYY-MM-DD); missing on proposals saved before checklists */
  checklist?: { text: string, assigneeId: number | null, due: string | null }[]
}

export type CreationDraftProposal = OrganizationProposal | ProjectProposal | IssueProposal
