import { customFieldSchema } from "./schema"
import { DUPLICATE_OPTION_MESSAGE, FIELD_NAME_SCHEMA, findField, listOptions, listedField } from "./customFields"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const customFieldOptionsService = service("customFieldOptions")

type UpdateCustomFieldOptionInput = {
  departmentId: number
  fieldId: number
  optionId: number
  name?: string
  archived?: boolean
}

/** Renames an option, archives it or restores it; shared by the route and the MCP tool. */
export const updateCustomFieldOption = async({ departmentId, fieldId, optionId, name, archived }: UpdateCustomFieldOptionInput) => {
  if (!(await findField(departmentId, fieldId))) {
    return fail(404, `Custom field ${fieldId} not found`)
  }
  const options = await listOptions(fieldId)
  const option = options.find(current => current.id === optionId)
  if (!option) {
    return fail(404, `Option ${optionId} not found`)
  }

  const trimmed = name?.trim()
  if (trimmed !== undefined && options.some(current => current.id !== optionId && current.name === trimmed)) {
    return fail(409, DUPLICATE_OPTION_MESSAGE)
  }

  await customFieldOptionsService.update(optionId, { name: trimmed ?? option.name, archived: archived ?? option.archived })
  const updated = await listedField(departmentId, fieldId)
  return updated ? ok(updated) : fail(404, `Custom field ${fieldId} not found`)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/options/update",
    // department admins configure their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["customFields"],
      operationId: "updateCustomFieldOption",
      summary: "Rename an option, archive it or restore it",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          fieldId: { type: "number" },
          optionId: { type: "number" },
          name: FIELD_NAME_SCHEMA,
          archived: { type: "boolean" },
        },
        required: ["handler", "fieldId", "optionId"],
      },
      response: {
        200: customFieldSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      const result = await updateCustomFieldOption({ departmentId: handler.targetDepartmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
