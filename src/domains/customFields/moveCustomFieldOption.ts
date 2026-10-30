import { customFieldSchema } from "./schema"
import { findField, listOptions, listedField } from "./customFields"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"

const customFieldOptionsService = service("customFieldOptions")

type MoveCustomFieldOptionInput = {
  departmentId: number
  fieldId: number
  optionId: number
  /** 0-based, counting the field's active options only: archived ones keep to the end. */
  position: number
}

/** Moves an active option in its field's list; shared by the route and the MCP tool. */
export const moveCustomFieldOption = async({ departmentId, fieldId, optionId, position }: MoveCustomFieldOptionInput) => {
  if (!(await findField(departmentId, fieldId))) {
    return fail(404, `Custom field ${fieldId} not found`)
  }

  const moved = await transaction(async() => {
    const options = await listOptions(fieldId)
    const moving = options.find(option => option.id === optionId)
    if (!moving) {
      return false
    }

    const rest = options.filter(option => option.id !== optionId)
    const active = rest.filter(option => !option.archived)
    const archived = rest.filter(option => option.archived)
    const index = Math.min(position, active.length)
    const ordered = [...active.slice(0, index), moving, ...active.slice(index), ...archived]
    for (const [newPosition, option] of ordered.entries()) {
      if (option.position !== newPosition) {
        await customFieldOptionsService.update(option.id, { position: newPosition })
      }
    }
    return true
  })
  if (!moved) {
    return fail(404, `Option ${optionId} not found`)
  }

  const updated = await listedField(departmentId, fieldId)
  return updated ? ok(updated) : fail(404, `Custom field ${fieldId} not found`)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/options/move",
    // department admins configure their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["customFields"],
      operationId: "moveCustomFieldOption",
      summary: "Move an option in its field's list",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          fieldId: { type: "number" },
          optionId: { type: "number" },
          position: { type: "number", minimum: 0 },
        },
        required: ["handler", "fieldId", "optionId", "position"],
      },
      response: {
        200: customFieldSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      const result = await moveCustomFieldOption({ departmentId: handler.targetDepartmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
