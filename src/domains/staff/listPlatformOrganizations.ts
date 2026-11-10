import { type SQL, and, asc, count, desc, ilike, isNotNull, isNull, sql } from "drizzle-orm"
import { daysAgo, monthStart } from "./platformUsage"
import { qualified } from "$utils/drizzle/qualified"
import { paginationSchema } from "./schema"
import {
  aiUsageTable,
  assistantConversationsTable,
  departmentsTable,
  issuesTable,
  organizationUsersTable,
  organizationsTable,
  usersTable,
} from "$schemas"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fromMicroUsd } from "$utils/aiPrices"
import { requireRole } from "$utils/auth/securityHook"
import { db } from "$utils/drizzle"
import { containsPattern } from "$utils/drizzle/filters"

const organizations = organizationsTable
const members = organizationUsersTable

const DEFAULT_ITEMS = 20

// "Recent" on this listing: the last 30 days
const RECENT_DAYS = 30

/** Each organization's numbers, as correlated subqueries on the listed row. */
const organizationStats = (now: Date) => {
  // ISO strings: dates inside raw `sql` aren't serialized by the driver
  const recent = daysAgo(now, RECENT_DAYS).toISOString()
  const since = monthStart(now).toISOString()
  return {
    members: sql<number>`(select count(*) from ${members} where ${qualified(members.organizationId)} = ${qualified(organizations.id)})`.mapWith(Number),
    activeMembers: sql<number>`(
      select count(*) from ${members} inner join ${usersTable} on ${qualified(usersTable.id)} = ${qualified(members.userId)}
      where ${qualified(members.organizationId)} = ${qualified(organizations.id)} and ${qualified(usersTable.lastActiveAt)} >= ${recent}
    )`.mapWith(Number),
    lastActivityAt: sql<string | null>`(
      select max(${qualified(usersTable.lastActiveAt)}) from ${members} inner join ${usersTable} on ${qualified(usersTable.id)} = ${qualified(members.userId)}
      where ${qualified(members.organizationId)} = ${qualified(organizations.id)}
    )`,
    departments: sql<number>`(
      select count(*) from ${departmentsTable}
      where ${qualified(departmentsTable.organizationId)} = ${qualified(organizations.id)} and ${qualified(departmentsTable.archivedAt)} is null
    )`.mapWith(Number),
    issuesOpened: sql<number>`(
      select count(*) from ${issuesTable} inner join ${departmentsTable} on ${qualified(departmentsTable.id)} = ${qualified(issuesTable.departmentId)}
      where ${qualified(departmentsTable.organizationId)} = ${qualified(organizations.id)} and ${qualified(issuesTable.openedAt)} >= ${recent}
    )`.mapWith(Number),
    assistantConversations: sql<number>`(
      select count(*) from ${assistantConversationsTable}
      where ${qualified(assistantConversationsTable.organizationId)} = ${qualified(organizations.id)} and ${qualified(assistantConversationsTable.creationTimestamp)} >= ${recent}
    )`.mapWith(Number),
    aiCost: sql<number>`(
      select coalesce(sum(${qualified(aiUsageTable.costMicroUsd)}), 0) from ${aiUsageTable}
      where ${qualified(aiUsageTable.organizationId)} = ${qualified(organizations.id)} and ${qualified(aiUsageTable.creationTimestamp)} >= ${since}
    )`.mapWith(Number),
  }
}

export const SORTER_ENUM = ["name", "-name", "creationTimestamp", "-creationTimestamp", "aiCost", "-aiCost", "lastActivity", "-lastActivity"] as const
type PlatformOrganizationsSorter = (typeof SORTER_ENUM)[number]

type ListPlatformOrganizationsInput = {
  page?: number
  nItems?: number
  sorter?: PlatformOrganizationsSorter
  /** Part of the name. */
  q?: string
  blocked?: boolean
}

/**
 * A page of every organization on the platform, with how it uses it: members (and those active in the last
 * 30 days), departments, issues and Alvy conversations of the last 30 days, last activity and AI cost this
 * month. Sorted by an aggregate, so built by hand rather than with `paginatedList`; same response shape.
 */
export const listPlatformOrganizations = async({ page = 1, nItems = DEFAULT_ITEMS, sorter = "name", q, blocked }: ListPlatformOrganizationsInput, now = new Date()) => {
  const stats = organizationStats(now)
  const where = and(
    q?.trim() ? ilike(organizations.name, containsPattern(q.trim())) : undefined,
    blocked === undefined ? undefined : blocked ? isNotNull(organizations.blockedAt) : isNull(organizations.blockedAt),
  )

  const sortColumn: Record<string, SQL | typeof organizations.name | typeof organizations.creationTimestamp> = {
    name: organizations.name,
    creationTimestamp: organizations.creationTimestamp,
    aiCost: stats.aiCost,
    lastActivity: stats.lastActivityAt,
  }
  const descending = sorter.startsWith("-")
  const column = sortColumn[sorter.replace(/^-/, "")] ?? organizations.name
  // never active sorts last either way
  const orderBy = [descending ? sql`${desc(column)} nulls last` : sql`${asc(column)} nulls last`, asc(organizations.id)]

  const [rows, [total]] = await Promise.all([
    db()
      .select({
        id: organizations.id,
        name: organizations.name,
        creationTimestamp: organizations.creationTimestamp,
        blockedAt: organizations.blockedAt,
        blockedReason: organizations.blockedReason,
        ...stats,
      })
      .from(organizations)
      .where(where)
      .orderBy(...orderBy)
      .limit(nItems)
      .offset((page - 1) * nItems),
    db().select({ total: count() }).from(organizations).where(where),
  ])

  const totalItems = total?.total ?? 0
  return {
    items: rows.map(({ aiCost, lastActivityAt, creationTimestamp, blockedAt, ...row }) => ({
      ...row,
      creationTimestamp: creationTimestamp.toISOString(),
      blockedAt: blockedAt?.toISOString() ?? null,
      lastActivityAt: lastActivityAt ? new Date(lastActivityAt).toISOString() : null,
      aiCostThisMonthUsd: fromMicroUsd(aiCost),
    })),
    pagination: { page, nItems, totalItems, totalPages: Math.ceil(totalItems / nItems) },
  }
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/platform/organizations/list",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "listPlatformOrganizations",
      summary: "Get every organization on the platform, with how it uses it",
      body: {
        type: "object",
        properties: {
          page: { type: "number", minimum: 1 },
          nItems: { type: "number", minimum: 1, maximum: 100 },
          sorter: { type: "string", enum: SORTER_ENUM },
          q: { type: "string", maxLength: 255 },
          blocked: { type: "boolean" },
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
                  creationTimestamp: { type: "string", format: "date-time" },
                  // blocked by the staff, and why; both null when it isn't
                  blockedAt: { type: ["string", "null"], format: "date-time" },
                  blockedReason: { type: ["string", "null"] },
                  members: { type: "number" },
                  // members who used the app in the last 30 days
                  activeMembers: { type: "number" },
                  // the latest any member used the app; null if none ever did
                  lastActivityAt: { type: ["string", "null"], format: "date-time" },
                  // not archived
                  departments: { type: "number" },
                  // in the last 30 days
                  issuesOpened: { type: "number" },
                  assistantConversations: { type: "number" },
                  aiCostThisMonthUsd: { type: "number" },
                },
                required: ["id", "name", "creationTimestamp", "blockedAt", "blockedReason", "members", "activeMembers", "lastActivityAt", "departments", "issuesOpened", "assistantConversations", "aiCostThisMonthUsd"],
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
    handler: async(req, reply) => reply.send(await listPlatformOrganizations(req.body)),
  })
}
