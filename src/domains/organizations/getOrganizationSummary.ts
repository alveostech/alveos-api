import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"
import service from "$utils/service"

const organizationUsersService = service("organizationUsers")
const departmentsService = service("departments")

/** An organization's headline counts; shared by the route and the MCP tool. */
export const getOrganizationSummary = async(organizationId: number) => {
  // `users` counts every membership, blocked ones included (as the users list does);
  // `admins` only active ones, since a blocked admin has no admin rights
  const [users, admins, blocked, departments] = await Promise.all([
    organizationUsersService.count({ where: { organizationId } }),
    organizationUsersService.count({ where: { organizationId, role: ORGANIZATION_USER_ROLE.ADMIN, blocked: false } }),
    organizationUsersService.count({ where: { organizationId, blocked: true } }),
    departmentsService.count({ where: { organizationId } }),
  ])

  return { users, admins, blocked, departments }
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/summary",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_ADMIN, USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["organizations"],
      operationId: "getOrganizationSummary",
      summary: "Get the organization's headline counts: members, active admins, blocked members, departments",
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
        },
        required: ["handler"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            users: { type: "number" },
            admins: { type: "number" },
            blocked: { type: "number" },
            departments: { type: "number" },
          },
          required: ["users", "admins", "blocked", "departments"],
          additionalProperties: false,
        },
      },
    },
    handler: async(req, reply) => {
      return reply.send(await getOrganizationSummary(req.body.handler.targetOrganizationId))
    },
  })
}
