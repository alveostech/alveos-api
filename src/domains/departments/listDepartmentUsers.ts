import { departmentUserPublicSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"

const departmentUsersService = service("departmentUsers")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list-users",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["departments"],
      operationId: "listDepartmentUsers",
      summary: "Get the users belonging to a department, with their membership role",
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
        },
        required: ["handler"],
      },
      response: {
        200: {
          type: "array",
          items: departmentUserPublicSchema,
        },
      },
    },
    handler: async(req, reply) => {
      const { targetDepartmentId } = req.body.handler

      const memberships = await departmentUsersService.list({
        where: { departmentId: targetDepartmentId },
        with: { organizationUser: { with: { user: true } } },
      })

      const users = memberships.flatMap(({ organizationUser, role }) => {
        const user = organizationUser?.user
        if (!user) {
          return []
        }
        const { passwordHash: _passwordHash, ...publicUser } = user
        return [{ ...publicUser, role }]
      })

      return reply.send(users)
    },
  })
}
