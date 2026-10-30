import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"

const departmentsService = service("departments")
const projectsService = service("projects")

/** Deletes a department of `organizationId`, with its memberships; shared by the route and the MCP tool. */
export const deleteDepartment = async({ organizationId, departmentId }: { organizationId: number, departmentId: number }) => {
  // the department must belong to the organization the caller is admin of
  const department = await departmentsService.get(departmentId)
  if (!department || department.organizationId !== organizationId) {
    return fail(404, `Department ${departmentId} not found`)
  }

  // a project's lead department is fixed
  if (await projectsService.count({ where: { leadDepartmentId: departmentId } }) > 0) {
    return fail(409, "This department leads projects")
  }

  // DepartmentUsers rows go with it (onDelete: "cascade")
  await departmentsService.delete(departmentId)

  return ok({ id: departmentId })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/delete",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["departments"],
      operationId: "deleteDepartment",
      summary: "Delete a department of an organization, with all its memberships",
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
          departmentId: { type: "number" },
        },
        required: ["handler", "departmentId"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            id: { type: "number" },
          },
          required: ["id"],
          additionalProperties: false,
        },
        404: {
          type: "object",
          properties: {
            message: { type: "string" },
          },
          required: ["message"],
          additionalProperties: false,
        },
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
      const result = await deleteDepartment({ organizationId: req.body.handler.targetOrganizationId, departmentId: req.body.departmentId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
