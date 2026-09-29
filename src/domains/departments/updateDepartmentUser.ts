import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import service from "$utils/service"

const departmentUsersService = service("departmentUsers")

const messageSchema = {
  type: "object",
  properties: {
    message: { type: "string" },
  },
  required: ["message"],
  additionalProperties: false,
} as const

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/update-user",
    // department admins manage their own department; org admins inherit DEPARTMENT_ADMIN
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["departments"],
      operationId: "updateDepartmentUser",
      summary: "Change a member's role in the department",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: {
              targetDepartmentId: { type: "number" },
            },
            required: ["targetDepartmentId"],
          },
          userId: { type: "number" },
          role: { type: "string", enum: [DEPARTMENT_USER_ROLE.ADMIN, DEPARTMENT_USER_ROLE.MEMBER] },
        },
        required: ["handler", "userId", "role"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            userId: { type: "number" },
            role: { type: "string", enum: [DEPARTMENT_USER_ROLE.ADMIN, DEPARTMENT_USER_ROLE.MEMBER] },
          },
          required: ["userId", "role"],
          additionalProperties: false,
        },
        403: messageSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { targetDepartmentId: departmentId } = req.body.handler
      const { userId, role } = req.body

      // Same rule as the organization's members: nobody changes their own membership,
      // which also keeps at least one admin in the department.
      if (userId === req.user?.id) {
        return reply.status(403).send({ message: "You can't change your own membership" })
      }

      const [membership] = await departmentUsersService.list({
        where: { departmentId, organizationUser: { userId } },
        limit: 1,
      })
      if (!membership) {
        return reply.status(404).send({ message: `User ${userId} is not a member of this department` })
      }

      await departmentUsersService.update(membership.id, { role })

      return reply.send({ userId, role })
    },
  })
}
