import { issueFieldSchema } from "./schema"
import { FIELD_VALUE_PROPERTIES, eventValue, fieldValuesOf, issueFields, listTypeFields, saveFieldValue, toValueRows, type FieldValueInput } from "./fields"
import { findIssueInDepartment, issueHandlerSchema, recordEvents } from "./issues"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_EVENT_KIND } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"

const issuesService = service("issues")

type SetIssueFieldValueInput = FieldValueInput & {
  actorId: number
  departmentId: number
  issueId: number
}

/**
 * Sets what an issue holds in one of its type's fields and logs it. A required field can't be
 * cleared, and a save that changes nothing logs nothing. Shared by the route and the MCP tool.
 */
export const setIssueFieldValue = async({ actorId, departmentId, issueId, ...input }: SetIssueFieldValueInput) => {
  const issue = await findIssueInDepartment(departmentId, issueId)
  if (!issue) {
    return fail(404, `Issue ${issueId} not found`)
  }

  const { fieldId } = input
  const field = (await listTypeFields(issue.typeId)).find(current => current.fieldId === fieldId)
  if (!field) {
    return fail(400, "This issue's type doesn't use this field, or it's archived")
  }

  const current = (await fieldValuesOf(issueId)).get(fieldId)
  const rows = toValueRows(field, input, current?.optionIds)
  if (!rows) {
    return fail(400, "The value doesn't fit this field")
  }
  if (field.required && rows.length === 0) {
    return fail(400, `${field.field.name} is required`)
  }

  const next = eventValue(rows)
  const before = current ? current.value ?? current.optionIds : null
  if (JSON.stringify(next) !== JSON.stringify(before)) {
    await transaction(async() => {
      await saveFieldValue(issueId, fieldId, rows)
      await recordEvents(issueId, actorId, [{ kind: ISSUE_EVENT_KIND.FIELD_VALUE_CHANGED, payload: { fieldId, to: next } }])
      await issuesService.update(issueId, { updateTimestamp: new Date() })
    })
  }

  const saved = (await issueFields(issueId, issue.typeId)).find(current => current.id === fieldId)
  return saved ? ok(saved) : fail(404, `Field ${fieldId} not found`)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/fields/set",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.PROJECT_ISSUE) },
    schema: {
      tags: ["issues"],
      operationId: "setIssueFieldValue",
      summary: "Set what an issue holds in a custom field",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
          fieldId: { type: "number" },
          ...FIELD_VALUE_PROPERTIES,
        },
        required: ["handler", "issueId", "fieldId"],
      },
      response: {
        200: issueFieldSchema,
        400: messageSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(handler)
      if (!departmentId) {
        return reply.status(404).send({ message: `Issue ${input.issueId} not found` })
      }
      const result = await setIssueFieldValue({ actorId: req.user?.id ?? 0, departmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
