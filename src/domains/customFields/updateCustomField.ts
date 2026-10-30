import { customFieldSchema } from "./schema"
import { DUPLICATE_FIELD_MESSAGE, FIELD_NAME_SCHEMA, findField, listedField } from "./customFields"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const customFieldsService = service("customFields")

type UpdateCustomFieldInput = {
  departmentId: number
  fieldId: number
  name?: string
  archived?: boolean
}

/** Renames a field, archives it or restores it; its kind never changes. Shared by the route and the MCP tool. */
export const updateCustomField = async({ departmentId, fieldId, name, archived }: UpdateCustomFieldInput) => {
  const field = await findField(departmentId, fieldId)
  if (!field) {
    return fail(404, `Custom field ${fieldId} not found`)
  }

  const trimmed = name?.trim()
  if (trimmed !== undefined && trimmed !== field.name) {
    const [existing] = await customFieldsService.list({ where: { departmentId, name: trimmed }, limit: 1 })
    if (existing) {
      return fail(409, DUPLICATE_FIELD_MESSAGE)
    }
  }

  await customFieldsService.update(fieldId, {
    name: trimmed ?? field.name,
    archivedAt: archived === undefined ? field.archivedAt : archived ? field.archivedAt ?? new Date() : null,
  })

  const updated = await listedField(departmentId, fieldId)
  return updated ? ok(updated) : fail(404, `Custom field ${fieldId} not found`)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/update",
    // department admins configure their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["customFields"],
      operationId: "updateCustomField",
      summary: "Rename a custom field, archive it or restore it",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          fieldId: { type: "number" },
          name: FIELD_NAME_SCHEMA,
          archived: { type: "boolean" },
        },
        required: ["handler", "fieldId"],
      },
      response: {
        200: customFieldSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      const result = await updateCustomField({ departmentId: handler.targetDepartmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
