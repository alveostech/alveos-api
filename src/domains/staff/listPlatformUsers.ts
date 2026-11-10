import { type SQL, and, asc, count, desc, eq, exists, ilike, inArray, or, sql } from "drizzle-orm"
import { monthStart } from "./platformUsage"
import { qualified } from "$utils/drizzle/qualified"
import { paginationSchema } from "./schema"
import { aiUsageTable, organizationUsersTable, organizationsTable, usersTable } from "$schemas"
import { JsonSchemaFastifyInstance } from "$types"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"
import { USER_ROLE } from "$types/roles"
import { ACCOUNT_ROLE, AVATAR_COLOR } from "$types/users"
import { fromMicroUsd } from "$utils/aiPrices"
import { requireRole } from "$utils/auth/securityHook"
import { db } from "$utils/drizzle"
import { containsPattern } from "$utils/drizzle/filters"

const users = usersTable
const members = organizationUsersTable

const DEFAULT_ITEMS = 20

export const SORTER_ENUM = [
  "name", "-name", "email", "-email", "creationTimestamp", "-creationTimestamp", "lastActiveAt", "-lastActiveAt", "aiCost", "-aiCost",
] as const
type PlatformUsersSorter = (typeof SORTER_ENUM)[number]

type ListPlatformUsersInput = {
  page?: number
  nItems?: number
  sorter?: PlatformUsersSorter
  /** Part of the name or the email. */
  q?: string
  role?: ACCOUNT_ROLE
  blocked?: boolean
  /** Only the members of this organization. */
  organizationId?: number
}

/**
 * A page of every account on the platform: its role, whether it's blocked, its organizations, when it last
 * used the app and what its AI calls cost this month. Sorted by an aggregate, so built by hand rather than
 * with `paginatedList`; same response shape.
 */
export const listPlatformUsers = async({ page = 1, nItems = DEFAULT_ITEMS, sorter = "name", q, role, blocked, organizationId }: ListPlatformUsersInput, now = new Date()) => {
  const aiCost = sql<number>`(
    select coalesce(sum(${qualified(aiUsageTable.costMicroUsd)}), 0) from ${aiUsageTable}
    where ${qualified(aiUsageTable.userId)} = ${qualified(users.id)} and ${qualified(aiUsageTable.creationTimestamp)} >= ${monthStart(now).toISOString()}
  )`.mapWith(Number)

  const search = q?.trim() && containsPattern(q.trim())
  const where = and(
    search ? or(ilike(users.name, search), ilike(users.email, search)) : undefined,
    role ? eq(users.role, role) : undefined,
    blocked === undefined ? undefined : eq(users.blocked, blocked),
    organizationId === undefined
      ? undefined
      : exists(db().select({ one: sql`1` }).from(members).where(and(sql`${qualified(members.userId)} = ${qualified(users.id)}`, eq(members.organizationId, organizationId)))),
  )

  const sortColumn: Record<string, SQL | typeof users.name> = {
    name: users.name,
    email: users.email,
    creationTimestamp: sql`${qualified(users.creationTimestamp)}`,
    lastActiveAt: sql`${qualified(users.lastActiveAt)}`,
    aiCost,
  }
  const column = sortColumn[sorter.replace(/^-/, "")] ?? users.name
  // never active sorts last either way
  const order = sorter.startsWith("-") ? sql`${desc(column)} nulls last` : sql`${asc(column)} nulls last`

  const [rows, [total]] = await Promise.all([
    db()
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        avatarColor: users.avatarColor,
        role: users.role,
        accountCompleted: users.accountCompleted,
        blocked: users.blocked,
        lastActiveAt: users.lastActiveAt,
        creationTimestamp: users.creationTimestamp,
        aiCost,
      })
      .from(users)
      .where(where)
      .orderBy(order, asc(users.id))
      .limit(nItems)
      .offset((page - 1) * nItems),
    db().select({ total: count() }).from(users).where(where),
  ])

  const memberships = rows.length === 0
    ? []
    : await db()
      .select({
        userId: members.userId,
        id: organizationsTable.id,
        name: organizationsTable.name,
        role: members.role,
        blocked: members.blocked,
      })
      .from(members)
      .innerJoin(organizationsTable, eq(organizationsTable.id, members.organizationId))
      .where(inArray(members.userId, rows.map(row => row.id)))
      .orderBy(asc(organizationsTable.name))

  const totalItems = total?.total ?? 0
  return {
    items: rows.map(({ aiCost: cost, lastActiveAt, creationTimestamp, ...row }) => ({
      ...row,
      lastActiveAt: lastActiveAt?.toISOString() ?? null,
      creationTimestamp: creationTimestamp.toISOString(),
      organizations: memberships
        .filter(membership => membership.userId === row.id)
        .map(({ userId: _userId, ...membership }) => membership),
      aiCostThisMonthUsd: fromMicroUsd(cost),
    })),
    pagination: { page, nItems, totalItems, totalPages: Math.ceil(totalItems / nItems) },
  }
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/platform/users/list",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "listPlatformUsers",
      summary: "Get every account on the platform, with its organizations, activity and AI cost",
      body: {
        type: "object",
        properties: {
          page: { type: "number", minimum: 1 },
          nItems: { type: "number", minimum: 1, maximum: 100 },
          sorter: { type: "string", enum: SORTER_ENUM },
          q: { type: "string", maxLength: 255 },
          role: { type: "string", enum: Object.values(ACCOUNT_ROLE) },
          blocked: { type: "boolean" },
          organizationId: { type: "number" },
        },
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "number" },
                  name: { type: "string" },
                  email: { type: "string" },
                  avatarColor: { type: "string", enum: Object.values(AVATAR_COLOR) },
                  role: { type: "string", enum: Object.values(ACCOUNT_ROLE) },
                  // false: invited, account not completed yet
                  accountCompleted: { type: "boolean" },
                  // blocked account-wide
                  blocked: { type: "boolean" },
                  lastActiveAt: { type: ["string", "null"], format: "date-time" },
                  creationTimestamp: { type: "string", format: "date-time" },
                  organizations: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        id: { type: "number" },
                        name: { type: "string" },
                        role: { type: "string", enum: Object.values(ORGANIZATION_USER_ROLE) },
                        // blocked in that organization by its admins
                        blocked: { type: "boolean" },
                      },
                      required: ["id", "name", "role", "blocked"],
                      additionalProperties: false,
                    },
                  },
                  aiCostThisMonthUsd: { type: "number" },
                },
                required: ["id", "name", "email", "avatarColor", "role", "accountCompleted", "blocked", "lastActiveAt", "creationTimestamp", "organizations", "aiCostThisMonthUsd"],
                additionalProperties: false,
              },
            },
            pagination: paginationSchema,
          },
          required: ["items", "pagination"],
          additionalProperties: false,
        },
      },
    },
    handler: async(req, reply) => reply.send(await listPlatformUsers(req.body)),
  })
}
