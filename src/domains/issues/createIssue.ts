import { eq, sql } from "drizzle-orm"
import { issueListItemSchema } from "./schema"
import { CHECKLIST_TEXT_SCHEMA, checklistOwnerError, reminderFor } from "./checklist"
import { FIELD_VALUE_PROPERTIES, listTypeFields, toNewIssueValueRows, type FieldValueInput } from "./fields"
import { DUE_SCHEMA, LABEL_SCHEMA, PRIORITY_SCHEMA, canUseProject, closedAtFor, findIssueInDepartment, isAssignable, issueAssigneeError, issueProjectError, recordEvents, toListItem } from "./issues"
import { confirmIssueDraft, draftFileToIssueSource, findIssueDraftToConfirm } from "$domains/creationDrafts/issueDrafts"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { departmentsTable } from "$schemas/DepartmentsTable"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_EVENT_KIND, ISSUE_PRIORITY, ISSUE_STATUS_KIND } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { db, transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"

const issuesService = service("issues")
const issueFieldValuesService = service("issueFieldValues")
const issueStatusesService = service("issueStatuses")
const issueTypesService = service("issueTypes")
const issueChecklistItemsService = service("issueChecklistItems")

/** An item the issue's checklist starts with. */
export type NewChecklistItemInput = { text: string, assigneeId?: number | null, due?: string | null, reminder?: boolean }

type CreateIssueInput = {
  /** Who creates it. */
  actorId: number
  departmentId: number
  title: string
  description?: string
  typeId: number
  priority: ISSUE_PRIORITY
  /** The department's first Open status if omitted. */
  statusId?: number
  assigneeId?: number | null
  /** YYYY-MM-DD */
  due?: string | null
  labels?: string[]
  /** Only for the type with a requester. */
  requesterName?: string | null
  /** Values of the type's fields; every required one needs a value. */
  fields?: FieldValueInput[]
  /** The project it goes in, one of the actor's. */
  projectId?: number | null
  /** The items its checklist starts with, in order; each assignee is one of the department's or the project's people. */
  checklist?: NewChecklistItemInput[]
  /** The actor's open issue draft in the department, analyzed to fill the form: its file becomes the issue's first source, not reviewed. */
  draftId?: number | null
}

/** Takes the department's next issue number; the row stays locked until the transaction ends. */
export const takeIssueNumber = async(departmentId: number) => {
  const [row] = await db()
    .update(departmentsTable)
    .set({ nextIssueNumber: sql`${departmentsTable.nextIssueNumber} + 1` })
    .where(eq(departmentsTable.id, departmentId))
    .returning({ next: departmentsTable.nextIssueNumber })
  if (!row) {
    throw new Error(`Department ${departmentId} not found`)
  }
  return row.next - 1
}

/**
 * Creates an issue in its home department; shared by the route and the MCP tool. With `draftId`, the draft is
 * confirmed with the issue (once: a second try is 409) and its file then becomes the issue's first source,
 * without a review (the form already holds what the model read in it); the issue stays if that step fails. `checklist`: the items it starts with, e.g. read in that file.
 */
export const createIssue = async({ actorId, departmentId, title, description = "", typeId, priority, statusId, assigneeId = null, due = null, labels = [], requesterName = null, fields = [], projectId = null, checklist = [], draftId = null }: CreateIssueInput) => {
  const [type] = await issueTypesService.list({ where: { id: typeId, departmentId }, limit: 1 })
  if (!type || type.archived) {
    return fail(400, `Issue type ${typeId} can't be used in this department`)
  }
  if (requesterName && !type.hasRequester) {
    return fail(400, "Only the issue type with a requester takes a requester")
  }

  const statuses = await issueStatusesService.list({ where: { departmentId } })
  const status = statusId === undefined
    ? statuses.find(current => current.kind === ISSUE_STATUS_KIND.OPEN)
    : statuses.find(current => current.id === statusId)
  if (!status) {
    return fail(400, `Status ${statusId} can't be used in this department`)
  }

  if (projectId !== null && !(await canUseProject(actorId, departmentId, projectId))) {
    return fail(400, issueProjectError)
  }
  if (assigneeId !== null && !(await isAssignable(departmentId, assigneeId, projectId))) {
    return fail(400, issueAssigneeError)
  }
  for (const { assigneeId: owner = null } of checklist) {
    if (owner !== null && !(await isAssignable(departmentId, owner, projectId))) {
      return fail(400, checklistOwnerError)
    }
  }

  const fieldValues = toNewIssueValueRows(await listTypeFields(typeId), fields)
  if (fieldValues.error !== undefined) {
    return fail(400, fieldValues.error)
  }

  if (draftId !== null) {
    const draft = await findIssueDraftToConfirm({ draftId, actorId, departmentId })
    if (draft.error) {
      return fail(draft.error.status, draft.error.message)
    }
  }

  const issueId = await transaction(async() => {
    // first, so the same draft makes one issue
    if (draftId !== null && !await confirmIssueDraft(draftId)) {
      return null
    }
    const issue = await issuesService.insert({
      departmentId,
      projectId,
      number: await takeIssueNumber(departmentId),
      title: title.trim(),
      description,
      typeId,
      statusId: status.id,
      priority,
      assigneeId,
      creatorId: actorId,
      due,
      labels: [...new Set(labels.map(label => label.trim()).filter(Boolean))],
      requesterName: requesterName?.trim() || null,
      closedAt: closedAtFor(status.kind, null),
      // the SLA clock only runs in Open statuses
      ...(status.kind !== ISSUE_STATUS_KIND.OPEN && { slaStoppedSince: new Date() }),
    })
    await recordEvents(issue.id, actorId, [{ kind: ISSUE_EVENT_KIND.CREATED, payload: {} }])
    if (fieldValues.rows.length > 0) {
      await issueFieldValuesService.insert(fieldValues.rows.map(row => ({ ...row, issueId: issue.id })))
    }
    // part of the creation: no "item added" event for each
    if (checklist.length > 0) {
      await issueChecklistItemsService.insert(checklist.map(item => ({
        issueId: issue.id,
        text: item.text.trim(),
        creatorId: actorId,
        assigneeId: item.assigneeId ?? null,
        due: item.due ?? null,
        reminder: reminderFor(item.due ?? null, item.reminder ?? false),
      })))
    }
    return issue.id
  })
  if (issueId === null) {
    return fail(409, "The draft was already confirmed")
  }
  if (draftId !== null) {
    await draftFileToIssueSource({ draftId, issueId, uploaderId: actorId })
  }

  const created = await findIssueInDepartment(departmentId, issueId)
  return created ? ok(toListItem(created)) : fail(404, `Issue ${issueId} not found`)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/create",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issues"],
      operationId: "createIssue",
      summary: "Create an issue in a department",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          // at least one non-whitespace character
          title: { type: "string", maxLength: 255, pattern: "\\S" },
          description: { type: "string", maxLength: 20000 },
          typeId: { type: "number" },
          priority: PRIORITY_SCHEMA,
          statusId: { type: "number" },
          assigneeId: { type: ["number", "null"] },
          due: DUE_SCHEMA,
          labels: { type: "array", maxItems: 20, items: LABEL_SCHEMA },
          projectId: { type: ["number", "null"] },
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
          // from createIssueDraft, once its file is uploaded: the file becomes the issue's first source
          draftId: { type: ["number", "null"] },
          requesterName: { type: ["string", "null"], maxLength: 255 },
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
        },
        required: ["handler", "title", "typeId", "priority"],
      },
      response: {
        200: issueListItemSchema,
        400: messageSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      const result = await createIssue({ actorId: req.user?.id ?? 0, departmentId: handler.targetDepartmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
