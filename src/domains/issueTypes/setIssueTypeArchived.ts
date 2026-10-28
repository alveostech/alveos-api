import { issueTypeSchema } from "./schema"
import { listTypes } from "./types"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"

const issueTypesService = service("issueTypes")

/**
 * Archives or restores a type: archived, it can't be picked for new issues, while existing ones keep it.
 * Types are never deleted. Shared by the route and the MCP tool.
 */
export const setIssueTypeArchived = async({ departmentId, typeId, archived }: { departmentId: number, typeId: number, archived: boolean }) => {
  const type = (await listTypes(departmentId)).find(current => current.id === typeId)
  if (!type) {
    return fail(404, `Issue type ${typeId} not found`)
  }

  await issueTypesService.update(typeId, { archived })

  return ok({ ...type, archived })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/set-archived",
    // department admins configure their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issueTypes"],
      operationId: "setIssueTypeArchived",
      summary: "Archive or restore an issue type",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          typeId: { type: "number" },
          archived: { type: "boolean" },
        },
        required: ["handler", "typeId", "archived"],
      },
      response: {
        200: issueTypeSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await setIssueTypeArchived({
        departmentId: req.body.handler.targetDepartmentId,
        typeId: req.body.typeId,
        archived: req.body.archived,
      })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
