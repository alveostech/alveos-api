import { customFieldSchema } from "./schema"
import { DUPLICATE_OPTION_MESSAGE, FIELD_NAME_SCHEMA, findField, listOptions, listedField } from "./customFields"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { CUSTOM_FIELD_KIND } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const customFieldOptionsService = service("customFieldOptions")

const SELECT_KINDS = [CUSTOM_FIELD_KIND.SINGLE_SELECT, CUSTOM_FIELD_KIND.MULTI_SELECT]

/** Adds an option at the end of a select field's list; shared by the route and the MCP tool. */
export const createCustomFieldOption = async({ departmentId, fieldId, name }: { departmentId: number, fieldId: number, name: string }) => {
  const field = await findField(departmentId, fieldId)
  if (!field) {
    return fail(404, `Custom field ${fieldId} not found`)
  }
  if (!SELECT_KINDS.includes(field.kind)) {
    return fail(400, "Only select fields have options")
  }

  const trimmed = name.trim()
  const options = await listOptions(fieldId)
  if (options.some(option => option.name === trimmed)) {
    return fail(409, DUPLICATE_OPTION_MESSAGE)
  }

  await customFieldOptionsService.insert({ fieldId, name: trimmed, position: options.length })
  const updated = await listedField(departmentId, fieldId)
  return updated ? ok(updated) : fail(404, `Custom field ${fieldId} not found`)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/options/create",
    // department admins configure their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["customFields"],
      operationId: "createCustomFieldOption",
      summary: "Add an option to a select field",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          fieldId: { type: "number" },
          name: FIELD_NAME_SCHEMA,
        },
        required: ["handler", "fieldId", "name"],
      },
      response: {
        200: customFieldSchema,
        400: messageSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      const result = await createCustomFieldOption({ departmentId: handler.targetDepartmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
