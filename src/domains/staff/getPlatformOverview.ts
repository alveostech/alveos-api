import { and, count, gte, lt, sql } from "drizzle-orm"
import { costSum, daysAgo, monthStart, unpricedCount } from "./platformUsage"
import { aiUsageTable, organizationsTable, usersTable } from "$schemas"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { ACCOUNT_ROLE } from "$types/users"
import { fromMicroUsd } from "$utils/aiPrices"
import { requireRole } from "$utils/auth/securityHook"
import { db } from "$utils/drizzle"

const users = usersTable
const usage = aiUsageTable

/** One count of users matching `condition`, as a column of a single select. */
const usersWhere = (condition: ReturnType<typeof sql>) => sql<number>`count(*) filter (where ${condition})`.mapWith(Number)

/**
 * The whole platform at a glance: organizations, people (staff, pending invites, blocked), who used the app
 * lately, and what AI cost this month and the last.
 */
export const getPlatformOverview = async(now = new Date()) => {
  const thisMonth = monthStart(now)
  const lastMonth = monthStart(now, 1)

  const [[organizations], [people], [thisMonthUsage], [lastMonthUsage]] = await Promise.all([
    db()
      .select({ total: count(), blocked: sql<number>`count(*) filter (where ${organizationsTable.blockedAt} is not null)`.mapWith(Number) })
      .from(organizationsTable),
    db()
      .select({
        total: count(),
        staff: usersWhere(sql`${users.role} = ${ACCOUNT_ROLE.STAFF}`),
        pending: usersWhere(sql`not ${users.accountCompleted}`),
        blocked: usersWhere(sql`${users.blocked}`),
        active7Days: usersWhere(sql`${users.lastActiveAt} >= ${daysAgo(now, 7).toISOString()}`),
        active30Days: usersWhere(sql`${users.lastActiveAt} >= ${daysAgo(now, 30).toISOString()}`),
      })
      .from(users),
    db().select({ cost: costSum, calls: count(), unpricedCalls: unpricedCount }).from(usage).where(gte(usage.creationTimestamp, thisMonth)),
    db().select({ cost: costSum }).from(usage).where(and(gte(usage.creationTimestamp, lastMonth), lt(usage.creationTimestamp, thisMonth))),
  ])

  return {
    organizations: organizations?.total ?? 0,
    blockedOrganizations: organizations?.blocked ?? 0,
    users: {
      total: people?.total ?? 0,
      staff: people?.staff ?? 0,
      pending: people?.pending ?? 0,
      blocked: people?.blocked ?? 0,
      active7Days: people?.active7Days ?? 0,
      active30Days: people?.active30Days ?? 0,
    },
    aiCost: {
      since: thisMonth.toISOString(),
      thisMonthUsd: fromMicroUsd(thisMonthUsage?.cost ?? 0),
      lastMonthUsd: fromMicroUsd(lastMonthUsage?.cost ?? 0),
      callsThisMonth: thisMonthUsage?.calls ?? 0,
      // this month's calls whose model had no price: their cost isn't counted
      unpricedCallsThisMonth: thisMonthUsage?.unpricedCalls ?? 0,
    },
  }
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/platform/overview",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "getPlatformOverview",
      summary: "The platform at a glance: organizations, people, recent activity and AI cost",
      body: { type: "object", properties: {}, additionalProperties: false },
      response: {
        200: {
          type: "object",
          properties: {
            organizations: { type: "number" },
            blockedOrganizations: { type: "number" },
            users: {
              type: "object",
              properties: {
                total: { type: "number" },
                staff: { type: "number" },
                // invited, account not completed yet
                pending: { type: "number" },
                blocked: { type: "number" },
                // used the app in the last 7 / 30 days
                active7Days: { type: "number" },
                active30Days: { type: "number" },
              },
              required: ["total", "staff", "pending", "blocked", "active7Days", "active30Days"],
              additionalProperties: false,
            },
            aiCost: {
              type: "object",
              properties: {
                // the first day of this month, UTC
                since: { type: "string", format: "date-time" },
                thisMonthUsd: { type: "number" },
                lastMonthUsd: { type: "number" },
                callsThisMonth: { type: "number" },
                unpricedCallsThisMonth: { type: "number" },
              },
              required: ["since", "thisMonthUsd", "lastMonthUsd", "callsThisMonth", "unpricedCallsThisMonth"],
              additionalProperties: false,
            },
          },
          required: ["organizations", "blockedOrganizations", "users", "aiCost"],
          additionalProperties: false,
        },
      },
    },
    handler: async(_req, reply) => reply.send(await getPlatformOverview()),
  })
}
