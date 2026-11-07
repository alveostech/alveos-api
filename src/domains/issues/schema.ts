import { issuesTable } from "$schemas/IssuesTable"
import { issueEventsTable } from "$schemas/IssueEventsTable"
import { issueAttachmentsTable } from "$schemas/IssueAttachmentsTable"
import { issueChecklistItemsTable } from "$schemas/IssueChecklistItemsTable"
import { issueSharesTable } from "$schemas/IssueSharesTable"
import { customFieldOptionsTable } from "$schemas/CustomFieldOptionsTable"
import { customFieldsTable } from "$schemas/CustomFieldsTable"
import { issueMentionsTable } from "$schemas/IssueMentionsTable"
import { issueMessagesTable } from "$schemas/IssueMessagesTable"
import { issueStatusesTable } from "$schemas/IssueStatusesTable"
import { issueTypesTable } from "$schemas/IssueTypesTable"
import { departmentsTable } from "$schemas/DepartmentsTable"
import { projectsTable } from "$schemas/ProjectsTable"
import { usersTable } from "$schemas/UsersTable"
import { ISSUE_SLA_TARGET } from "$types/issues"
import { issueSourceSchema } from "./sourceViews"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"
import { z } from "zod"

const personSchema = selectSchema(usersTable).pick({ id: true, name: true, avatarColor: true })

// an issue as boards and lists show it: its own fields, plus what it points to, resolved
const issueListItemZod = selectSchema(issuesTable).omit({
  description: true,
  slaStoppedSince: true,
  slaStoppedMinutes: true,
  firstResponseMinutes: true,
  firstResponseBreachNotifiedAt: true,
  resolutionBreachNotifiedAt: true,
}).extend({
  // <department issuePrefix>-<number>, e.g. SUP-12
  key: z.string(),
  department: selectSchema(departmentsTable).pick({ id: true, name: true }),
  project: selectSchema(projectsTable).pick({ id: true, name: true }).nullable(),
  type: selectSchema(issueTypesTable).pick({ id: true, name: true, color: true }),
  status: selectSchema(issueStatusesTable).pick({ id: true, name: true, kind: true }),
  assignee: personSchema.nullable(),
  // the SLA target it works towards and when it's due (past it and not paused: breached); null without SLA or once Done
  sla: z.object({ target: z.enum(ISSUE_SLA_TARGET), dueAt: z.string(), paused: z.boolean() }).nullable(),
  checklist: z.object({ done: z.number(), total: z.number() }),
  // how many people outside the department it's shared with
  sharedWith: z.number(),
})

export const issueListItemSchema = zodToJsonSchema("issueListItemSchema", issueListItemZod)

// one line of the activity log; `payload`'s shape depends on `kind` (see IssueEventPayloads)
const issueEventZod = selectSchema(issueEventsTable).omit({ issueId: true, actorId: true }).extend({
  payload: z.record(z.string(), z.unknown()),
  actor: personSchema.nullable(),
})

export const issueEventSchema = zodToJsonSchema("issueEventSchema", issueEventZod)

// a file sent with a message; downloaded through getIssueAttachmentDownloadUrl
const issueAttachmentZod = selectSchema(issueAttachmentsTable).pick({
  id: true,
  fileName: true,
  mimeType: true,
  size: true,
  durationSeconds: true,
  creationTimestamp: true,
})

export const issueAttachmentSchema = zodToJsonSchema("issueAttachmentSchema", issueAttachmentZod)

// a reply or an internal note, with its author and files
const issueMessageZod = selectSchema(issueMessagesTable).omit({ issueId: true, authorId: true }).extend({
  author: personSchema.nullable(),
  attachments: z.array(issueAttachmentZod),
})

export const issueMessageSchema = zodToJsonSchema("issueMessageSchema", issueMessageZod)

// a message that mentioned the user, as their Mentions list shows it
export const issueMentionSchema = zodToJsonSchema(
  "issueMentionSchema",
  selectSchema(issueMentionsTable).pick({ id: true, readTimestamp: true, creationTimestamp: true }).extend({
    issue: selectSchema(issuesTable).pick({ id: true, title: true }).extend({
      key: z.string(),
      department: selectSchema(departmentsTable).pick({ id: true, name: true }),
    }),
    message: selectSchema(issueMessagesTable).pick({ id: true, internal: true }).extend({
      // the first words of its body
      excerpt: z.string(),
      author: personSchema.nullable(),
    }),
  }),
)

// a follow-up inside an issue, with its owner
const issueChecklistItemZod = selectSchema(issueChecklistItemsTable).pick({
  id: true,
  text: true,
  due: true,
  reminder: true,
  doneAt: true,
}).extend({
  assignee: personSchema.nullable(),
})

export const issueChecklistItemSchema = zodToJsonSchema("issueChecklistItemSchema", issueChecklistItemZod)

// an open item the user owns, as My work shows it
export const myChecklistItemSchema = zodToJsonSchema(
  "myChecklistItemSchema",
  selectSchema(issueChecklistItemsTable).pick({ id: true, text: true, due: true, reminder: true }).extend({
    issue: selectSchema(issuesTable).pick({ id: true, title: true }).extend({ key: z.string() }),
  }),
)

const fieldOptionZod = selectSchema(customFieldOptionsTable).pick({ id: true, name: true, archived: true })

// one of the issue's fields and what it holds: text or a date in `value`, picks in `optionIds`
const issueFieldZod = selectSchema(customFieldsTable).pick({ id: true, name: true, kind: true }).extend({
  required: z.boolean(),
  // read-only: the field was archived, and the issue keeps its value
  archived: z.boolean(),
  options: z.array(fieldOptionZod),
  value: z.string().nullable(),
  optionIds: z.array(z.number()),
})

export const issueFieldSchema = zodToJsonSchema("issueFieldSchema", issueFieldZod)

// an issue waiting for triage, with the required fields left empty, by name
export const triageIssueSchema = zodToJsonSchema(
  "triageIssueSchema",
  issueListItemZod.extend({ missingFields: z.array(z.string()) }),
)

// who an issue is shared with, first shared first
export const issueSharedWithSchema = zodToJsonSchema(
  "issueSharedWithSchema",
  z.object({ sharedWith: z.array(personSchema) }),
)

// someone an issue can be shared with
export const issueShareCandidateSchema = zodToJsonSchema(
  "issueShareCandidateSchema",
  selectSchema(usersTable).pick({ id: true, name: true, avatarColor: true, email: true }),
)

// an issue shared with the user, as Shared with me lists it
export const mySharedIssueSchema = zodToJsonSchema(
  "mySharedIssueSchema",
  selectSchema(issueSharesTable).pick({ id: true, creationTimestamp: true }).extend({
    sharedBy: personSchema.nullable(),
    issue: selectSchema(issuesTable).pick({ id: true, title: true }).extend({
      key: z.string(),
      department: selectSchema(departmentsTable).pick({ id: true, name: true }),
    }),
  }),
)

// a department an issue can move to, with the types it can take there
export const issueTransferTargetSchema = zodToJsonSchema(
  "issueTransferTargetSchema",
  selectSchema(departmentsTable).pick({ id: true, name: true }).extend({
    issueTypes: z.array(selectSchema(issueTypesTable).pick({ id: true, name: true, color: true })),
  }),
)

// everything the issue page shows; events refer to statuses and people by id, resolved in `refs`
export const issueDetailSchema = zodToJsonSchema(
  "issueDetailSchema",
  issueListItemZod.extend({
    description: z.string(),
    creator: personSchema.nullable(),
    events: z.array(issueEventZod),
    // oldest first
    messages: z.array(issueMessageZod),
    // oldest first
    checklistItems: z.array(issueChecklistItemZod),
    // in the order the type shows them
    fields: z.array(issueFieldZod),
    // the caller's access: SHARED means read and comment only; PROJECT edits it, but can't share or move it
    access: z.enum(["DEPARTMENT", "PROJECT", "SHARED"]),
    // who sees it through its project, and how many of them are outside the department
    projectMembers: z.number(),
    projectMembersOutside: z.number(),
    // people outside the department who can see it
    sharedWithPeople: z.array(personSchema),
    // the file of each source, for the events and notes their reviews wrote (`sourceId`); listIssueSources has the rest
    sourceFiles: z.array(z.object({ id: z.number(), fileName: z.string() })),
    // where it stands against both SLA targets, in minutes of the 24/7 clock; null when its type has no SLA
    slaDetail: z.object({
      firstResponse: z.object({ targetMinutes: z.number(), metInMinutes: z.number().nullable() }),
      resolution: z.object({ targetMinutes: z.number(), dueAt: z.string(), resolvedInMinutes: z.number().nullable() }),
      pausedMinutes: z.number(),
    }).nullable(),
    refs: z.object({
      statuses: z.array(selectSchema(issueStatusesTable).pick({ id: true, name: true, kind: true })),
      people: z.array(personSchema),
      fields: z.array(selectSchema(customFieldsTable).pick({ id: true, name: true }).extend({ options: z.array(fieldOptionZod) })),
      departments: z.array(selectSchema(departmentsTable).pick({ id: true, name: true })),
      projects: z.array(selectSchema(projectsTable).pick({ id: true, name: true })),
    }),
  }),
)

export const schemas = [
  issueListItemSchema,
  issueEventSchema,
  issueAttachmentSchema,
  issueMessageSchema,
  issueMentionSchema,
  issueChecklistItemSchema,
  myChecklistItemSchema,
  issueFieldSchema,
  triageIssueSchema,
  issueSharedWithSchema,
  issueShareCandidateSchema,
  mySharedIssueSchema,
  issueTransferTargetSchema,
  issueDetailSchema,
  issueSourceSchema,
]
