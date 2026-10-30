import { findField } from "./customFields"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const customFieldsService = service("customFields")
const issueFieldValuesService = service("issueFieldValues")

/** Deletes a field never filled in; one in use can only be archived. Shared by the route and the MCP tool. */
export const deleteCustomField = async({ departmentId, fieldId }: { departmentId: number, fieldId: number }) => {
  if (!(await findField(departmentId, fieldId))) {
    return fail(404, `Custom field ${fieldId} not found`)
  }
  if ((await issueFieldValuesService.count({ where: { fieldId } })) > 0) {
    return fail(409, "A field that issues use can only be archived")
  }

  await customFieldsService.delete(fieldId)
  return ok({ message: "Custom field deleted" })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/delete",
    // department admins configure their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["customFields"],
      operationId: "deleteCustomField",
      summary: "Delete a custom field no issue uses",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          fieldId: { type: "number" },
        },
        required: ["handler", "fieldId"],
      },
      response: {
        200: messageSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await deleteCustomField({ departmentId: req.body.handler.targetDepartmentId, fieldId: req.body.fieldId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
