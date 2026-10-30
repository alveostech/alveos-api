import { customFieldSchema } from "./schema"
import { DUPLICATE_FIELD_MESSAGE, FIELD_NAME_SCHEMA, listedField } from "./customFields"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { CUSTOM_FIELD_KIND } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const customFieldsService = service("customFields")

/** Adds a custom field to a department; a select field's options come afterwards. Shared by the route and the MCP tool. */
export const createCustomField = async({ departmentId, name, kind }: { departmentId: number, name: string, kind: CUSTOM_FIELD_KIND }) => {
  const trimmed = name.trim()
  const [existing] = await customFieldsService.list({ where: { departmentId, name: trimmed }, limit: 1 })
  if (existing) {
    return fail(409, DUPLICATE_FIELD_MESSAGE)
  }

  const { id } = await customFieldsService.insert({ departmentId, name: trimmed, kind })
  const field = await listedField(departmentId, id)
  return field ? ok(field) : fail(409, DUPLICATE_FIELD_MESSAGE)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/create",
    // department admins configure their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["customFields"],
      operationId: "createCustomField",
      summary: "Add a custom field to a department",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          name: FIELD_NAME_SCHEMA,
          kind: { type: "string", enum: Object.values(CUSTOM_FIELD_KIND) },
        },
        required: ["handler", "name", "kind"],
      },
      response: {
        200: customFieldSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      const result = await createCustomField({ departmentId: handler.targetDepartmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
