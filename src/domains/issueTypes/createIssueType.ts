import { issueTypeSchema } from "./schema"
import { colorSchema, listTypes } from "./types"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { DEFAULT_SLA_TARGETS } from "$domains/departments/templates"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import { ISSUE_TYPE_COLOR } from "$types/issues"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"

const issueTypesService = service("issueTypes")

/** Adds a type with every behaviour switched off, after the department's others; shared by the route and the MCP tool. */
export const createIssueType = async({ departmentId, name: rawName, color }: { departmentId: number, name: string, color: ISSUE_TYPE_COLOR }) => {
  const name = rawName.trim()

  const types = await listTypes(departmentId)
  if (types.some(type => type.name === name)) {
    return fail(409, "An issue type with this name already exists")
  }

  return ok(await issueTypesService.insert({ departmentId, name, color, slaTargets: DEFAULT_SLA_TARGETS, position: types.length }))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/create",
    // department admins configure their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issueTypes"],
      operationId: "createIssueType",
      summary: "Add an issue type to a department",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
          // at least one non-whitespace character
          name: { type: "string", maxLength: 255, pattern: "\\S" },
          color: colorSchema,
        },
        required: ["handler", "name", "color"],
      },
      response: {
        200: issueTypeSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await createIssueType({
        departmentId: req.body.handler.targetDepartmentId,
        name: req.body.name,
        color: req.body.color,
      })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
