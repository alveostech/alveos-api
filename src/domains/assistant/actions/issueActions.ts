import { z } from "zod"
import { CHECKLIST_TEXT_SCHEMA } from "$domains/issues/checklist"
import { type NewChecklistItemInput, createIssue } from "$domains/issues/createIssue"
import { FIELD_VALUE_PROPERTIES, type FieldValueInput } from "$domains/issues/fields"
import { DUE_SCHEMA, LABEL_SCHEMA, PRIORITY_SCHEMA, canUseProject, findIssueInDepartment, isAssignable, issueAssigneeError, issueProjectError } from "$domains/issues/issues"
import { canReopenIssue, isReopening, reopenForbiddenError, reopenReasonError } from "$domains/issues/reopen"
import { updateIssue } from "$domains/issues/updateIssue"
import { type AssistantIssueChange } from "$types/assistant"
import { ISSUE_PRIORITY } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"
import { departmentIdInput, issueKeyInput } from "../tools/readTools"
import { findIssueByKey } from "../tools/lookups"
import { type ActionContext, defineAction } from "./defineAction"

const departmentsService = service("departments")
const projectsService = service("projects")
const issueStatusesService = service("issueStatuses")
const issueTypesService = service("issueTypes")
const issueTypeFieldsService = service("issueTypeFields")
const usersService = service("users")

const priorityInput = z.enum(ISSUE_PRIORITY).describe("URGENT, HIGH, MEDIUM or LOW")
const dueInput = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("YYYY-MM-DD")
const labelsInput = z.array(z.string().trim().min(1).max(50)).max(20).describe("Prefer labels the department already uses")

const nameOf = async(userId: number | null) => (userId === null ? null : (await usersService.get(userId))?.name ?? null)

/** What a create-issue proposal keeps, as Alvy proposed it or as the person edited it: `createIssue`'s input. */
export type IssueProposal = {
  departmentId: number
  typeId: number
  title: string
  description: string
  priority: ISSUE_PRIORITY
  assigneeId: number | null
  due?: string | null
  labels?: string[]
  requesterName: string | null
  projectId: number | null
  /** Custom field values and the checklist it starts with: only the person's edits set them. */
  fields?: FieldValueInput[]
  checklist?: NewChecklistItemInput[]
}

/** JSON Schema of `IssueProposal`: the editable values of a proposal, and the edits the person confirms it with. */
export const issueProposalSchema = {
  type: "object",
  properties: {
    departmentId: { type: "number" },
    typeId: { type: "number" },
    // at least one non-whitespace character
    title: { type: "string", maxLength: 255, pattern: "\\S" },
    description: { type: "string", maxLength: 20000 },
    priority: PRIORITY_SCHEMA,
    assigneeId: { type: ["number", "null"] },
    due: DUE_SCHEMA,
    labels: { type: "array", maxItems: 20, items: LABEL_SCHEMA },
    requesterName: { type: ["string", "null"], maxLength: 255 },
    projectId: { type: ["number", "null"] },
    fields: {
      type: "array",
      maxItems: 100,
      items: {
        type: "object",
        properties: { fieldId: { type: "number" }, ...FIELD_VALUE_PROPERTIES },
        required: ["fieldId"],
        additionalProperties: false,
      },
    },
    checklist: {
      type: "array",
      maxItems: 50,
      items: {
        type: "object",
        properties: { text: CHECKLIST_TEXT_SCHEMA, assigneeId: { type: ["number", "null"] }, due: DUE_SCHEMA, reminder: { type: "boolean" } },
        required: ["text"],
        additionalProperties: false,
      },
    },
  },
  required: ["departmentId", "typeId", "title", "description", "priority", "assigneeId", "requesterName", "projectId"],
  additionalProperties: false,
} as const

/**
 * Checks the issue can go in its department (and project), for `userId`, and describes it. Alvy picks a
 * type without required fields; the person's edits can fill them, and `createIssue` checks their values.
 */
const describeIssue = async({ organizationId, user }: ActionContext, proposal: IssueProposal, { edited }: { edited: boolean }) => {
  const [department] = await departmentsService.list({ where: { id: proposal.departmentId, organizationId }, limit: 1 })
  const [type] = await issueTypesService.list({ where: { id: proposal.typeId, departmentId: proposal.departmentId, archived: false }, limit: 1 })
  if (!department || !type) {
    return fail(404, "Department or issue type not found: use get_department_options")
  }
  if (!edited) {
    const [requiredField] = await issueTypeFieldsService.list({ where: { typeId: type.id, required: true }, limit: 1 })
    if (requiredField) {
      return fail(400, `The type ${type.name} has required fields: pick another type`)
    }
  }
  const { projectId, assigneeId } = proposal
  if (projectId !== null && !await canUseProject(user.id, proposal.departmentId, projectId)) {
    return fail(400, `${issueProjectError}: use one of the person's projects, from list_projects`)
  }
  if (assigneeId !== null && !await isAssignable(proposal.departmentId, assigneeId, projectId)) {
    return fail(400, issueAssigneeError)
  }
  return ok({
    stored: { ...proposal, requesterName: type.hasRequester ? proposal.requesterName : null },
    preview: {
      department: department.name,
      project: projectId === null ? null : (await projectsService.get(projectId))?.name ?? null,
      issueType: type.name,
      title: proposal.title,
      description: proposal.description,
      priority: proposal.priority,
      assignee: await nameOf(assigneeId),
      due: proposal.due ?? null,
      labels: proposal.labels ?? [],
    },
  })
}

export const createIssueAction = defineAction({
  tool: {
    name: "propose_create_issue",
    description: "Propose a new issue in one of the person's departments, e.g. for each problem or request found in a shared file. "
      + "Get valid ids with get_department_options first; pick a type without required fields. "
      + "Put it in one of the person's projects (list_projects) whenever one fits: pick it from the context, ask which if several could, omit it only when none fits. "
      + "It's only created once the person confirms it in the app, where they can also edit it: say it's proposed, never that it's done.",
  },
  input: z.strictObject({
    departmentId: departmentIdInput,
    typeId: z.number().int().describe("An issue type of the department"),
    title: z.string().trim().min(1).max(255),
    description: z.string().max(20000).describe("Markdown: what's known, with the details from the file or the conversation"),
    priority: priorityInput,
    assigneeId: z.number().int().nullable().optional().describe("Someone among the department's or the project's people; omit to leave it unassigned"),
    due: dueInput.optional(),
    labels: labelsInput.optional(),
    requesterName: z.string().trim().min(1).max(255).optional().describe("Only for a type with a requester: who asked"),
    projectId: z.number().int().optional().describe("The project it belongs to, from list_projects, as the person said; omit for none"),
  }),
  security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN),
  prepare: (ctx, input) => describeIssue(ctx, {
    ...input,
    assigneeId: input.assigneeId ?? null,
    requesterName: input.requesterName ?? null,
    projectId: input.projectId ?? null,
  }, { edited: false }),
  revise: (ctx, edits: IssueProposal) => describeIssue(ctx, edits, { edited: true }),
  target: (_ctx, stored) => ({ targetDepartmentId: stored.departmentId }),
  async execute({ user }, { departmentId, ...input }) {
    const result = await createIssue({ actorId: user.id, departmentId, ...input })
    return result.error ? result : ok({ kind: "issue" as const, issueId: result.data.id, key: result.data.key })
  },
})

export const updateIssueAction = defineAction({
  tool: {
    name: "propose_update_issue",
    description: "Propose changing an issue's status, priority, assignee, due date or labels; only the fields given change. "
      + "Read it with get_issue and get valid ids with get_department_options first. "
      + "Reopening a closed issue (out of a Done status) needs reopenReason: ask the person why if they haven't said; "
      + "only its assignee, its creator or a department admin can reopen it. "
      + "It only changes once the person confirms it in the app: say it's proposed, never that it's done.",
  },
  input: z.strictObject({
    key: issueKeyInput,
    statusId: z.number().int().optional(),
    reopenReason: z.string().trim().min(1).max(5000).optional().describe("Only to reopen a closed issue: why, in the person's words"),
    priority: priorityInput.optional(),
    assigneeId: z.number().int().nullable().optional().describe("null unassigns it"),
    due: dueInput.nullable().optional().describe("YYYY-MM-DD; null clears it"),
    labels: labelsInput.optional().describe("The whole new list of labels"),
  }),
  security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.PROJECT_ISSUE),
  async prepare({ organizationId, user }, { key, reopenReason, ...changes }) {
    const found = await findIssueByKey(organizationId, key)
    const issue = found && await findIssueInDepartment(found.departmentId, found.id)
    if (!issue) {
      return fail(404, `Issue ${key} not found`)
    }
    const preview: AssistantIssueChange[] = []
    let reopening = false
    if (changes.statusId !== undefined && changes.statusId !== issue.statusId) {
      const [status] = await issueStatusesService.list({ where: { id: changes.statusId, departmentId: issue.departmentId }, limit: 1 })
      if (!status) {
        return fail(400, "Status not found in the issue's department: use get_department_options")
      }
      reopening = isReopening(issue.status.kind, status.kind)
      if (reopening && !await canReopenIssue(user.id, issue, issue.departmentId)) {
        return fail(403, reopenForbiddenError)
      }
      if (reopening && !reopenReason) {
        return fail(400, `${reopenReasonError}: ask the person why it's reopened`)
      }
      preview.push({ field: "status", from: issue.status.name, to: status.name })
    }
    if (changes.priority !== undefined && changes.priority !== issue.priority) {
      preview.push({ field: "priority", from: issue.priority, to: changes.priority })
    }
    if (changes.assigneeId !== undefined && changes.assigneeId !== issue.assigneeId) {
      if (changes.assigneeId !== null && !await isAssignable(issue.departmentId, changes.assigneeId, issue.projectId)) {
        return fail(400, "The assignee must be a member of the issue's department or project")
      }
      preview.push({ field: "assignee", from: issue.assignee?.name ?? null, to: await nameOf(changes.assigneeId) })
    }
    if (changes.due !== undefined && changes.due !== issue.due) {
      preview.push({ field: "due", from: issue.due, to: changes.due })
    }
    if (changes.labels !== undefined && changes.labels.join(",") !== issue.labels.join(",")) {
      preview.push({ field: "labels", from: issue.labels.join(", ") || null, to: changes.labels.join(", ") || null })
    }
    if (preview.length === 0) {
      return fail(400, "Nothing would change: the issue already is like that")
    }
    return ok({
      stored: { issueId: issue.id, departmentId: issue.departmentId, key, ...changes, ...reopening && { reopenReason } },
      preview: { key, title: issue.title, changes: preview },
    })
  },
  target: (_ctx, stored) => ({ targetIssueId: stored.issueId, actsOnIssueId: stored.issueId }),
  async execute({ user }, { key, ...input }) {
    const result = await updateIssue({ actorId: user.id, ...input })
    return result.error ? result : ok({ kind: "issue" as const, issueId: input.issueId, key })
  },
})
