import { z } from "zod"
import { createIssue } from "$domains/issues/createIssue"
import { findIssueInDepartment, isAssignable } from "$domains/issues/issues"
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
import { defineAction } from "./defineAction"

const departmentsService = service("departments")
const issueStatusesService = service("issueStatuses")
const issueTypesService = service("issueTypes")
const issueTypeFieldsService = service("issueTypeFields")
const usersService = service("users")

const priorityInput = z.enum(ISSUE_PRIORITY).describe("URGENT, HIGH, MEDIUM or LOW")
const dueInput = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("YYYY-MM-DD")
const labelsInput = z.array(z.string().trim().min(1).max(50)).max(20).describe("Prefer labels the department already uses")

const nameOf = async(userId: number | null) => (userId === null ? null : (await usersService.get(userId))?.name ?? null)

export const createIssueAction = defineAction({
  tool: {
    name: "propose_create_issue",
    description: "Propose a new issue in one of the person's departments, e.g. for each problem or request found in a shared file. "
      + "Get valid ids with get_department_options first; pick a type without required fields. "
      + "It's only created once the person confirms it in the app: say it's proposed, never that it's done.",
  },
  input: z.strictObject({
    departmentId: departmentIdInput,
    typeId: z.number().int().describe("An issue type of the department"),
    title: z.string().trim().min(1).max(255),
    description: z.string().max(20000).describe("Markdown: what's known, with the details from the file or the conversation"),
    priority: priorityInput,
    assigneeId: z.number().int().nullable().optional().describe("Someone among the department's people; omit to leave it unassigned"),
    due: dueInput.optional(),
    labels: labelsInput.optional(),
    requesterName: z.string().trim().min(1).max(255).optional().describe("Only for a type with a requester: who asked"),
  }),
  security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN),
  async prepare({ organizationId }, input) {
    const [department] = await departmentsService.list({ where: { id: input.departmentId, organizationId }, limit: 1 })
    const [type] = await issueTypesService.list({ where: { id: input.typeId, departmentId: input.departmentId, archived: false }, limit: 1 })
    if (!department || !type) {
      return fail(404, "Department or issue type not found: use get_department_options")
    }
    const [requiredField] = await issueTypeFieldsService.list({ where: { typeId: type.id, required: true }, limit: 1 })
    if (requiredField) {
      return fail(400, `The type ${type.name} has required fields: pick another type`)
    }
    const assigneeId = input.assigneeId ?? null
    if (assigneeId !== null && !await isAssignable(input.departmentId, assigneeId)) {
      return fail(400, "The assignee must be one of the department's people")
    }
    return ok({
      stored: { ...input, assigneeId, requesterName: type.hasRequester ? input.requesterName ?? null : null },
      preview: {
        department: department.name,
        issueType: type.name,
        title: input.title,
        description: input.description,
        priority: input.priority,
        assignee: await nameOf(assigneeId),
        due: input.due ?? null,
        labels: input.labels ?? [],
      },
    })
  },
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
