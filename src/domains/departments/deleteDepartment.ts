import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"

const departmentsService = service("departments")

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
      },
    },
    handler: async(req, reply) => {
      const { targetOrganizationId } = req.body.handler
      const { departmentId } = req.body

      // the department must belong to the organization the caller is admin of
      const department = await departmentsService.get(departmentId)
      if (!department || department.organizationId !== targetOrganizationId) {
        return reply.status(404).send({ message: `Department ${departmentId} not found` })
      }

      // DepartmentUsers rows go with it (onDelete: "cascade")
      await departmentsService.delete(departmentId)

      return reply.send({ id: departmentId })
    },
  })
}
