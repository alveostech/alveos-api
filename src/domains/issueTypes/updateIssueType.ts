import { issueTypeSchema } from "./schema"
import { ONE_REQUESTER_MESSAGE, colorSchema, listTypes, slaTargetsBodySchema } from "./types"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import type { IssueTypeSchema } from "$schemas"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"

const issueTypesService = service("issueTypes")

type IssueTypeChanges = Partial<Pick<IssueTypeSchema, "name" | "color" | "hasRequester" | "publicReplies" | "slaEnabled" | "slaTargets">>

/** Changes a type's name, badge and behaviour (only the ones given); shared by the route and the MCP tool. */
export const updateIssueType = async({ departmentId, typeId, ...rawChanges }: { departmentId: number, typeId: number } & IssueTypeChanges) => {
  const changes: IssueTypeChanges = { ...rawChanges, name: rawChanges.name?.trim() }

  const types = await listTypes(departmentId)
  const type = types.find(current => current.id === typeId)
  if (!type) {
    return fail(404, `Issue type ${typeId} not found`)
  }

  const others = types.filter(current => current.id !== typeId)
  if (changes.name !== undefined && others.some(current => current.name === changes.name)) {
    return fail(409, "An issue type with this name already exists")
  }
  if (changes.hasRequester && others.some(current => current.hasRequester)) {
    return fail(409, ONE_REQUESTER_MESSAGE)
  }

  const defined = Object.fromEntries(Object.entries(changes as Record<string, unknown>).filter(([, value]) => value !== undefined)) as IssueTypeChanges
  await issueTypesService.update(typeId, defined)

  return ok({ ...type, ...defined })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/update",
    // department admins configure their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issueTypes"],
      operationId: "updateIssueType",
      summary: "Change an issue type's name, badge colour, behaviour or SLA targets",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          typeId: { type: "number" },
          // at least one non-whitespace character
          name: { type: "string", maxLength: 255, pattern: "\\S" },
          color: colorSchema,
          hasRequester: { type: "boolean" },
          publicReplies: { type: "boolean" },
          slaEnabled: { type: "boolean" },
          slaTargets: slaTargetsBodySchema,
        },
        required: ["handler", "typeId"],
      },
      response: {
        200: issueTypeSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...changes } = req.body
      const result = await updateIssueType({ departmentId: handler.targetDepartmentId, ...changes })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
