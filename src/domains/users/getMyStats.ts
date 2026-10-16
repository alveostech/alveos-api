import { JsonSchemaFastifyInstance } from "$types"
import type { UserSchema } from "$schemas/UsersTable"
import { listedItemsWhere } from "$domains/knowledge/items"
import { requireAuth } from "$utils/auth/securityHook"
import service from "$utils/service"

const organizationUsersService = service("organizationUsers")
const departmentUsersService = service("departmentUsers")
const knowledgeItemsService = service("knowledgeItems")
const sessionsService = service("sessions")

/** A user's personal stats across their organizations; shared by the route and the MCP tool. */
export const getMyStats = async(user: UserSchema) => {
  const userId = user.id

  // blocked memberships don't count, as they're hidden from the user everywhere else
  const [organizations, departments, knowledgeItems, activeSessions] = await Promise.all([
    organizationUsersService.count({ where: { userId, blocked: false } }),
    departmentUsersService.count({ where: { organizationUser: { userId, blocked: false } } }),
    knowledgeItemsService.count({ where: { authorId: userId, ...listedItemsWhere } }),
    sessionsService.count({ where: { userId, expiresAt: { gt: new Date() } } }),
  ])

  return {
    organizations,
    departments,
    knowledgeItems,
    activeSessions,
    memberSince: user.creationTimestamp.toISOString(),
  }
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/me/stats",
    config: { security: requireAuth() },
    schema: {
      tags: ["users"],
      operationId: "getMyStats",
      summary: "Get the current user's personal stats, across every organization they belong to",
      body: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            organizations: { type: "number" },
            departments: { type: "number" },
            // knowledge items they created that are listed (pending uploads left out)
            knowledgeItems: { type: "number" },
            // unexpired sessions, the current one included
            activeSessions: { type: "number" },
            memberSince: { type: "string", format: "date-time" },
          },
          required: ["organizations", "departments", "knowledgeItems", "activeSessions", "memberSince"],
          additionalProperties: false,
        },
        401: {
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
      if (!req.user) {
        return reply.status(401).send({ message: "Unauthorized" })
      }

      return reply.send(await getMyStats(req.user))
    },
  })
}
