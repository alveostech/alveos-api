import { eq } from "drizzle-orm"
import {
  rangeBodyProperties,
  topUsersByCost,
  usageBreakdown,
  usageBreakdownProperties,
  usageBreakdownRequired,
  usageRange,
  userCostSchema,
} from "./platformUsage"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { aiUsageTable } from "$schemas"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const organizationsService = service("organizations")

const TOP_USERS = 10

type GetPlatformOrganizationUsageInput = {
  organizationId: number
  from?: string
  to?: string
}

/** One organization's AI usage over a range (this month so far by default): cost and calls per operation, per day, and its top people. */
export const getPlatformOrganizationUsage = async({ organizationId, from, to }: GetPlatformOrganizationUsageInput) => {
  const range = usageRange({ from, to })
  if (!range) {
    return fail(400, "The range is backwards or longer than a year")
  }

  const organization = await organizationsService.get(organizationId)
  if (!organization) {
    return fail(404, `Organization ${organizationId} not found`)
  }

  const scope = eq(aiUsageTable.organizationId, organizationId)
  const [breakdown, byUser] = await Promise.all([usageBreakdown(scope, range), topUsersByCost(scope, range, TOP_USERS)])

  return ok({
    organization: {
      id: organization.id,
      name: organization.name,
      creationTimestamp: organization.creationTimestamp.toISOString(),
      blockedAt: organization.blockedAt?.toISOString() ?? null,
      blockedReason: organization.blockedReason,
    },
    ...breakdown,
    byUser,
  })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/platform/organizations/usage",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "getPlatformOrganizationUsage",
      summary: "One organization's AI usage and cost over a range",
      description: "From the first day of this month (UTC) to now unless `from` / `to` say otherwise; at most a year.",
      body: {
        type: "object",
        properties: {
          organizationId: { type: "number" },
          ...rangeBodyProperties,
        },
        required: ["organizationId"],
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            organization: {
              type: "object",
              properties: {
                id: { type: "number" },
                name: { type: "string" },
                creationTimestamp: { type: "string", format: "date-time" },
                // blocked by the staff, and why; both null when it isn't
                blockedAt: { type: ["string", "null"], format: "date-time" },
                blockedReason: { type: ["string", "null"] },
              },
              required: ["id", "name", "creationTimestamp", "blockedAt", "blockedReason"],
              additionalProperties: false,
            },
            ...usageBreakdownProperties,
            // the people who cost the most, most first
            byUser: { type: "array", items: userCostSchema },
          },
          required: ["organization", ...usageBreakdownRequired, "byUser"],
          additionalProperties: false,
        },
        400: messageSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await getPlatformOrganizationUsage(req.body)
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
