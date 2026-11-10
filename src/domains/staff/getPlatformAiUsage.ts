import { and, count, desc, eq, gte, lt } from "drizzle-orm"
import { costSum, rangeBodyProperties, usageBreakdown, usageBreakdownProperties, usageBreakdownRequired, usageRange } from "./platformUsage"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { aiUsageTable, organizationsTable } from "$schemas"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { fromMicroUsd } from "$utils/aiPrices"
import { requireRole } from "$utils/auth/securityHook"
import { db } from "$utils/drizzle"

const usage = aiUsageTable

const TOP_ORGANIZATIONS = 20

type GetPlatformAiUsageInput = {
  from?: string
  to?: string
}

/**
 * The whole platform's AI usage over a range (this month so far by default): cost per operation, per day,
 * and the organizations that cost the most. Calls made while creating an organization (no organization
 * yet) are in the totals, not in the organizations.
 */
export const getPlatformAiUsage = async({ from, to }: GetPlatformAiUsageInput) => {
  const range = usageRange({ from, to })
  if (!range) {
    return fail(400, "The range is backwards or longer than a year")
  }

  const [breakdown, organizations] = await Promise.all([
    usageBreakdown(undefined, range),
    db()
      .select({ id: organizationsTable.id, name: organizationsTable.name, calls: count(), cost: costSum })
      .from(usage)
      .innerJoin(organizationsTable, eq(organizationsTable.id, usage.organizationId))
      .where(and(gte(usage.creationTimestamp, range.from), lt(usage.creationTimestamp, range.to)))
      .groupBy(organizationsTable.id, organizationsTable.name)
      .orderBy(desc(costSum), desc(count()))
      .limit(TOP_ORGANIZATIONS),
  ])

  return ok({
    ...breakdown,
    byOrganization: organizations.map(({ id, name, calls, cost }) => ({ organization: { id, name }, calls, costUsd: fromMicroUsd(cost) })),
  })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/platform/ai-usage",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "getPlatformAiUsage",
      summary: "The platform's AI usage and cost over a range",
      description: "From the first day of this month (UTC) to now unless `from` / `to` say otherwise; at most a year.",
      body: {
        type: "object",
        properties: rangeBodyProperties,
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            ...usageBreakdownProperties,
            // the organizations that cost the most, most first
            byOrganization: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  organization: {
                    type: "object",
                    properties: { id: { type: "number" }, name: { type: "string" } },
                    required: ["id", "name"],
                    additionalProperties: false,
                  },
                  calls: { type: "number" },
                  costUsd: { type: "number" },
                },
                required: ["organization", "calls", "costUsd"],
                additionalProperties: false,
              },
            },
          },
          required: [...usageBreakdownRequired, "byOrganization"],
          additionalProperties: false,
        },
        400: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await getPlatformAiUsage(req.body)
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
