import { type IssueProposal, issueProposalSchema } from "./issueActions"
import type { AssistantActionSchema } from "$schemas/AssistantActionsTable"
import { ASSISTANT_ACTION_STATUS, ASSISTANT_ACTION_TYPE } from "$types/assistant"

/**
 * An action as the app shows it: what Alvy proposed, where it stands, and what came of it. `issue`:
 * a create-issue proposal's values while it's proposed, for the form the person edits it in.
 */
export type AssistantActionView = Pick<AssistantActionSchema, "id" | "type" | "status" | "preview" | "outcome" | "error"> & { issue: IssueProposal | null }

export const toActionView = ({ id, type, status, preview, outcome, error, input }: AssistantActionSchema): AssistantActionView => ({
  id,
  type,
  status,
  preview,
  outcome,
  error,
  // stored by createIssueAction, so an IssueProposal (`projectId` missing on proposals stored before projects)
  issue: type === ASSISTANT_ACTION_TYPE.CREATE_ISSUE && status === ASSISTANT_ACTION_STATUS.PROPOSED
    ? { projectId: null, ...input } as IssueProposal
    : null,
})

const nullableString = { type: ["string", "null"] }

/** JSON Schema of `AssistantActionView`, for the routes that answer with actions. */
export const assistantActionSchema = {
  $id: "assistantActionSchema",
  type: "object",
  properties: {
    id: { type: "number" },
    type: { type: "string", enum: ["CREATE_ISSUE", "UPDATE_ISSUE", "CREATE_ARTICLE_DRAFT", "UPDATE_ARTICLE", "SAVE_FILE_TO_KNOWLEDGE"] },
    status: { type: "string", enum: ["PROPOSED", "DONE", "FAILED", "DISMISSED"] },
    // each type fills its own fields, see AssistantActionPreview
    preview: {
      type: "object",
      properties: {
        department: { type: "string" },
        project: nullableString,
        space: { type: "string" },
        issueType: { type: "string" },
        key: { type: "string" },
        title: { type: "string" },
        description: { type: "string" },
        content: { type: "string" },
        priority: { type: "string" },
        assignee: nullableString,
        due: nullableString,
        labels: { type: "array", items: { type: "string" } },
        changes: {
          type: "array",
          items: {
            type: "object",
            properties: {
              field: { type: "string", enum: ["status", "priority", "assignee", "due", "labels"] },
              from: nullableString,
              to: nullableString,
            },
            required: ["field", "from", "to"],
          },
        },
        before: {
          type: "object",
          properties: { title: { type: "string" }, content: { type: "string" } },
          required: ["title", "content"],
        },
        fileName: { type: "string" },
      },
    },
    // set once it's done
    outcome: {
      anyOf: [
        {
          type: "object",
          properties: {
            kind: { type: "string", enum: ["issue"] },
            issueId: { type: "number" },
            key: { type: "string" },
          },
          required: ["kind", "issueId", "key"],
        },
        {
          type: "object",
          properties: {
            kind: { type: "string", enum: ["knowledgeItem"] },
            itemId: { type: "number" },
            departmentId: { type: ["number", "null"] },
            // missing on results stored before project spaces
            projectId: { type: ["number", "null"] },
            folderId: { type: ["number", "null"] },
            title: { type: "string" },
          },
          required: ["kind", "itemId", "departmentId", "folderId", "title"],
        },
        { type: "null" },
      ],
    },
    // why it failed, once confirmed
    error: nullableString,
    issue: { anyOf: [issueProposalSchema, { type: "null" }] },
  },
  required: ["id", "type", "status", "preview", "outcome", "error", "issue"],
} as const
