import { departmentSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"
import { transaction } from "$utils/drizzle/transaction"
import { DEPARTMENT_TEMPLATE } from "$types/issues"
import { seedDepartmentTemplate } from "./templates"

const departmentsService = service("departments")

/** The first free issue prefix in the organization: the name's first three letters, then SUP2, SUP3, ... */
const freeIssuePrefix = async(organizationId: number, name: string) => {
  const taken = new Set((await departmentsService.list({ where: { organizationId } })).map(department => department.issuePrefix))
  const base = name.normalize("NFD").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "DEP"

  let prefix = base
  for (let n = 2; taken.has(prefix); n++) {
    prefix = `${base}${n}`
  }
  return prefix
}

/** Creates a department in `organizationId`, seeded from `template`; shared by the route and the MCP tool. */
export const createDepartment = async({ organizationId, name: rawName, template = DEPARTMENT_TEMPLATE.BLANK }: {
  organizationId: number
  name: string
  template?: DEPARTMENT_TEMPLATE
}) => {
  const name = rawName.trim()

  const [existing] = await departmentsService.list({ where: { organizationId, name }, limit: 1 })
  if (existing) {
    return fail(409, "A department with this name already exists")
  }

  return ok(await transaction(async() => {
    const department = await departmentsService.insert({ organizationId, name, issuePrefix: await freeIssuePrefix(organizationId, name) })
    await seedDepartmentTemplate(department.id, template)
    return department
  }))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/create",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["departments"],
      operationId: "createDepartment",
      summary: "Create a department in an organization",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: {
              targetOrganizationId: { type: "number" },
            },
            required: ["targetOrganizationId"],
          },
          // at least one non-whitespace character
          name: { type: "string", maxLength: 255, pattern: "\\S" },
          template: {
            type: "string",
            enum: [DEPARTMENT_TEMPLATE.SUPPORT, DEPARTMENT_TEMPLATE.DEVELOPMENT, DEPARTMENT_TEMPLATE.OPERATIONS, DEPARTMENT_TEMPLATE.BLANK],
          },
        },
        required: ["handler", "name"],
      },
      response: {
        200: departmentSchema,
        409: {
          type: "object",
          properties: {
            message: { type: "string" },
          },
          required: ["message"],
          additionalProperties: false,
        },
      },
    },
    handler: async(req, reply) => {
      const result = await createDepartment({
        organizationId: req.body.handler.targetOrganizationId,
        name: req.body.name,
        template: req.body.template,
      })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
