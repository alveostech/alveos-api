import { and, desc, eq, gte, ne, sql, sum, count } from "drizzle-orm"
import { aiUsageTable, usersTable } from "$schemas"
import { JsonSchemaFastifyInstance } from "$types"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { db } from "$utils/drizzle"

const usage = aiUsageTable

const MAX_USERS = 10

/** The first day of `now`'s month, UTC: the period AI usage is summed over. */
const monthStart = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))

/**
 * An organization's AI usage this month (UTC): input and output tokens and calls per operation, and the people who
 * used the most (background indexing has no person). For cost tracking and, later, AI credits.
 */
export const getOrganizationAiUsage = async(organizationId: number, now = new Date()) => {
  const since = monthStart(now)
  // the staff's prompt previews are internal cost, not the organization's
  const inPeriod = and(eq(usage.organizationId, organizationId), gte(usage.creationTimestamp, since), ne(usage.operation, AI_USAGE_OPERATION.PROMPT_PREVIEW))

  const [operations, people] = await Promise.all([
    db()
      .select({ operation: usage.operation, calls: count(), inputTokens: sum(usage.inputTokens), outputTokens: sum(usage.outputTokens) })
      .from(usage)
      .where(inPeriod)
      .groupBy(usage.operation),
    db()
      .select({ id: usersTable.id, name: usersTable.name, calls: count(), inputTokens: sum(usage.inputTokens), outputTokens: sum(usage.outputTokens) })
      .from(usage)
      .innerJoin(usersTable, eq(usersTable.id, usage.userId))
      .where(inPeriod)
      .groupBy(usersTable.id, usersTable.name)
      .orderBy(desc(sql`sum(${usage.inputTokens})`))
      .limit(MAX_USERS),
  ])

  // every operation listed, at 0 when unused, in a fixed order
  const byOperation = Object.values(AI_USAGE_OPERATION).filter(operation => operation !== AI_USAGE_OPERATION.PROMPT_PREVIEW).map(operation => {
    const row = operations.find(candidate => candidate.operation === operation)
    return { operation, calls: row?.calls ?? 0, inputTokens: Number(row?.inputTokens ?? 0), outputTokens: Number(row?.outputTokens ?? 0) }
  })

  return {
    since: since.toISOString(),
    inputTokens: byOperation.reduce((total, { inputTokens }) => total + inputTokens, 0),
    outputTokens: byOperation.reduce((total, { outputTokens }) => total + outputTokens, 0),
    byOperation,
    byUser: people.map(({ id, name, calls, inputTokens, outputTokens }) => ({ user: { id, name }, calls, inputTokens: Number(inputTokens ?? 0), outputTokens: Number(outputTokens ?? 0) })),
  }
}

const countsSchema = {
  calls: { type: "number" },
  inputTokens: { type: "number" },
  outputTokens: { type: "number" },
} as const

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/ai-usage",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_ADMIN, USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["organizations"],
      operationId: "getOrganizationAiUsage",
      summary: "An organization's AI usage this month: tokens and calls per operation, and per person",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetOrganizationId: { type: "number" } },
            required: ["targetOrganizationId"],
          },
        },
        required: ["handler"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            // start of the period: the first day of the month, UTC
            since: { type: "string", format: "date-time" },
            inputTokens: { type: "number" },
            outputTokens: { type: "number" },
            byOperation: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  operation: { type: "string", enum: Object.values(AI_USAGE_OPERATION) },
                  ...countsSchema,
                },
                required: ["operation", "calls", "inputTokens", "outputTokens"],
              },
            },
            byUser: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  user: {
                    type: "object",
                    properties: { id: { type: "number" }, name: { type: "string" } },
                    required: ["id", "name"],
                  },
                  ...countsSchema,
                },
                required: ["user", "calls", "inputTokens", "outputTokens"],
              },
            },
          },
          required: ["since", "inputTokens", "outputTokens", "byOperation", "byUser"],
        },
      },
    },
    handler: async(req, reply) => reply.send(await getOrganizationAiUsage(req.body.handler.targetOrganizationId)),
  })
}
