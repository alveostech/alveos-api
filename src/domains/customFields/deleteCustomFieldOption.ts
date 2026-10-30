import { customFieldSchema } from "./schema"
import { findField, listOptions, listedField } from "./customFields"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const customFieldOptionsService = service("customFieldOptions")
const issueFieldValuesService = service("issueFieldValues")

/** Deletes an option no issue picked; one in use can only be archived. Shared by the route and the MCP tool. */
export const deleteCustomFieldOption = async({ departmentId, fieldId, optionId }: { departmentId: number, fieldId: number, optionId: number }) => {
  if (!(await findField(departmentId, fieldId))) {
    return fail(404, `Custom field ${fieldId} not found`)
  }
  const options = await listOptions(fieldId)
  if (!options.some(option => option.id === optionId)) {
    return fail(404, `Option ${optionId} not found`)
  }
  if ((await issueFieldValuesService.count({ where: { optionId } })) > 0) {
    return fail(409, "An option that issues use can only be archived")
  }

  await customFieldOptionsService.delete(optionId)
  const updated = await listedField(departmentId, fieldId)
  return updated ? ok(updated) : fail(404, `Custom field ${fieldId} not found`)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/options/delete",
    // department admins configure their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["customFields"],
      operationId: "deleteCustomFieldOption",
      summary: "Delete an option no issue picked",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          fieldId: { type: "number" },
          optionId: { type: "number" },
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
      const result = await deleteCustomFieldOption({ departmentId: handler.targetDepartmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
