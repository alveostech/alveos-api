import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import service from "$utils/service"
import { transaction } from "$utils/drizzle/transaction"

const organizationUsersService = service("organizationUsers")
const departmentsService = service("departments")
const departmentUsersService = service("departmentUsers")

const messageSchema = {
  type: "object",
  properties: {
    message: { type: "string" },
  },
  required: ["message"],
  additionalProperties: false,
} as const

const departmentRoleSchema = { type: "string", enum: [DEPARTMENT_USER_ROLE.ADMIN, DEPARTMENT_USER_ROLE.MEMBER] } as const

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/set-user-departments",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["organizations"],
      operationId: "setOrganizationUserDepartments",
      summary: "Replace a member's department memberships (and their role in each) with the given list",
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
          userId: { type: "number" },
          departments: {
            type: "array",
            items: {
              type: "object",
              properties: {
                departmentId: { type: "number" },
                role: departmentRoleSchema,
              },
              required: ["departmentId", "role"],
            },
          },
        },
        required: ["handler", "userId", "departments"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            departments: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "number" },
                  name: { type: "string" },
                  role: departmentRoleSchema,
                },
                required: ["id", "name", "role"],
                additionalProperties: false,
              },
            },
          },
          required: ["departments"],
          additionalProperties: false,
        },
        400: messageSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { targetOrganizationId } = req.body.handler
      const { userId, departments: requested } = req.body

      const requestedIds = requested.map(({ departmentId }) => departmentId)
      if (new Set(requestedIds).size !== requestedIds.length) {
        return reply.status(400).send({ message: "Each department can only appear once" })
      }

      const [membership] = await organizationUsersService.list({ where: { organizationId: targetOrganizationId, userId }, limit: 1 })
      if (!membership) {
        return reply.status(404).send({ message: `User ${userId} is not a member of this organization` })
      }

      // every requested department must belong to this organization
      const departments = await departmentsService.mGet(requestedIds)
      const ownDepartments = departments.flatMap(department =>
        department && department.organizationId === targetOrganizationId ? [department] : [],
      )
      if (ownDepartments.length !== requestedIds.length) {
        return reply.status(404).send({ message: "Department not found" })
      }

      // diff against the current memberships, so unchanged ones keep their row (and creationTimestamp)
      await transaction(async() => {
        const current = await departmentUsersService.list({ where: { organizationUserId: membership.id } })
        const roleByDepartmentId = new Map(requested.map(({ departmentId, role }) => [departmentId, role]))

        const toDelete = current.filter(({ departmentId }) => !roleByDepartmentId.has(departmentId))
        const toUpdate = current.filter(({ departmentId, role }) => {
          const requestedRole = roleByDepartmentId.get(departmentId)
          return requestedRole !== undefined && requestedRole !== role
        })
        const currentIds = new Set(current.map(({ departmentId }) => departmentId))
        const toInsert = requested.filter(({ departmentId }) => !currentIds.has(departmentId))

        await departmentUsersService.delete(toDelete.map(({ id }) => id))
        for (const { id, departmentId } of toUpdate) {
          await departmentUsersService.update(id, { role: roleByDepartmentId.get(departmentId) })
        }
        if (toInsert.length > 0) {
          await departmentUsersService.insert(
            toInsert.map(({ departmentId, role }) => ({ departmentId, organizationUserId: membership.id, role })),
          )
        }
      })

      const result = requested.flatMap(({ departmentId, role }) => {
        const department = ownDepartments.find(({ id }) => id === departmentId)
        return department ? [{ id: department.id, name: department.name, role }] : []
      })

      return reply.send({ departments: result })
    },
  })
}
