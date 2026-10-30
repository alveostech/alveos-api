import { issueTypeFieldSchema } from "./schema"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"

const issueTypesService = service("issueTypes")
const customFieldsService = service("customFields")
const issueTypeFieldsService = service("issueTypeFields")

type SetIssueTypeFieldsInput = {
  departmentId: number
  typeId: number
  /** The active fields the type uses, in the order its form shows them. */
  fields: { fieldId: number, required: boolean }[]
}

/**
 * Replaces which active fields a type uses, and how; an archived field's settings stay, for when
 * it's restored. Shared by the route and the MCP tool.
 */
export const setIssueTypeFields = async({ departmentId, typeId, fields }: SetIssueTypeFieldsInput) => {
  const [type] = await issueTypesService.list({ where: { id: typeId, departmentId }, limit: 1 })
  if (!type) {
    return fail(404, `Issue type ${typeId} not found`)
  }

  const active = await customFieldsService.list({ where: { departmentId, archivedAt: { isNull: true } }, columns: { id: true } })
  const activeIds = new Set(active.map(field => field.id))
  const fieldIds = fields.map(field => field.fieldId)
  if (new Set(fieldIds).size !== fieldIds.length || !fieldIds.every(fieldId => activeIds.has(fieldId))) {
    return fail(400, "Fields must be the department's active fields, each listed once")
  }

  await transaction(async() => {
    const current = await issueTypeFieldsService.list({ where: { typeId }, columns: { id: true, fieldId: true } })
    const replaced = current.filter(row => activeIds.has(row.fieldId)).map(row => row.id)
    if (replaced.length > 0) {
      await issueTypeFieldsService.delete(replaced)
    }
    if (fields.length > 0) {
      await issueTypeFieldsService.insert(fields.map((field, position) => ({ ...field, typeId, position })))
    }
  })

  return ok(fields)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/set-fields",
    // department admins configure their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issueTypes"],
      operationId: "setIssueTypeFields",
      summary: "Replace the custom fields an issue type uses, in order",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          typeId: { type: "number" },
          fields: {
            type: "array",
            maxItems: 100,
            items: {
              type: "object",
              properties: {
                fieldId: { type: "number" },
                required: { type: "boolean" },
              },
              required: ["fieldId", "required"],
              additionalProperties: false,
            },
          },
        },
        required: ["handler", "typeId", "fields"],
      },
      response: {
        200: { type: "array", items: issueTypeFieldSchema },
        400: messageSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      const result = await setIssueTypeFields({ departmentId: handler.targetDepartmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
