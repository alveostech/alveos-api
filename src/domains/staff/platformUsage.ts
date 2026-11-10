import { type Column, type SQL, and, count, desc, eq, getColumnTable, getTableName, gte, isNull, lt, sql, sum } from "drizzle-orm"
import { aiUsageTable, usersTable } from "$schemas"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { fromMicroUsd } from "$utils/aiPrices"
import { db } from "$utils/drizzle"

const usage = aiUsageTable

/**
 * A column as "Table"."column". Inside a correlated subquery of a single-table select, drizzle writes columns
 * unqualified, so "id" would name the subquery's own table: subqueries spell every column with this.
 */
export const qualified = (column: Column) => sql.raw(`"${getTableName(getColumnTable(column))}"."${column.name}"`)

const DAY_MS = 24 * 60 * 60 * 1000

// The longest range a usage breakdown covers: a year of days
export const MAX_RANGE_DAYS = 366

/** The first day of `now`'s month, UTC: the period AI cost is summed over. */
export const monthStart = (now: Date, monthsBack = 0) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsBack, 1))

export const daysAgo = (now: Date, days: number) => new Date(now.getTime() - days * DAY_MS)

/**
 * The range a breakdown covers: [from, to). This month so far by default. Null when it's backwards or
 * longer than MAX_RANGE_DAYS.
 */
export const usageRange = ({ from, to }: { from?: string, to?: string }, now = new Date()) => {
  const start = from ? new Date(from) : monthStart(now)
  const end = to ? new Date(to) : now
  if (end <= start || end.getTime() - start.getTime() > MAX_RANGE_DAYS * DAY_MS) {
    return null
  }
  return { from: start, to: end }
}

/** The summed cost of rows, in micro-USD; unpriced rows count as nothing (they're counted apart). */
export const costSum = sql<number>`coalesce(sum(${usage.costMicroUsd}), 0)`.mapWith(Number)
export const unpricedCount = sql<number>`count(*) filter (where ${isNull(usage.costMicroUsd)})`.mapWith(Number)

const inRange = (scope: SQL | undefined, range: { from: Date, to: Date }) =>
  and(scope, gte(usage.creationTimestamp, range.from), lt(usage.creationTimestamp, range.to))

/**
 * Cost, calls and tokens of the usage rows in `scope` over `range`: in all, per operation (every one listed,
 * at 0 when unused) and per UTC day (only the days with calls).
 */
export const usageBreakdown = async(scope: SQL | undefined, range: { from: Date, to: Date }) => {
  const where = inRange(scope, range)
  const day = sql<string>`to_char(date_trunc('day', ${usage.creationTimestamp} at time zone 'UTC'), 'YYYY-MM-DD')`

  const [operations, days] = await Promise.all([
    db()
      .select({
        operation: usage.operation,
        calls: count(),
        unpricedCalls: unpricedCount,
        inputTokens: sum(usage.inputTokens).mapWith(Number),
        outputTokens: sum(usage.outputTokens).mapWith(Number),
        cost: costSum,
      })
      .from(usage)
      .where(where)
      .groupBy(usage.operation),
    db()
      .select({ day, calls: count(), cost: costSum })
      .from(usage)
      .where(where)
      .groupBy(day)
      .orderBy(day),
  ])

  const byOperation = Object.values(AI_USAGE_OPERATION).map(operation => {
    const row = operations.find(candidate => candidate.operation === operation)
    return {
      operation,
      calls: row?.calls ?? 0,
      unpricedCalls: row?.unpricedCalls ?? 0,
      inputTokens: row?.inputTokens ?? 0,
      outputTokens: row?.outputTokens ?? 0,
      costUsd: fromMicroUsd(row?.cost ?? 0),
    }
  })

  return {
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    costUsd: fromMicroUsd(operations.reduce((total, row) => total + row.cost, 0)),
    calls: byOperation.reduce((total, row) => total + row.calls, 0),
    unpricedCalls: byOperation.reduce((total, row) => total + row.unpricedCalls, 0),
    byOperation,
    byDay: days.map(row => ({ day: row.day, calls: row.calls, costUsd: fromMicroUsd(row.cost) })),
  }
}

/** The people who cost the most over `range` in `scope`, most first. Background work (no person) isn't listed. */
export const topUsersByCost = async(scope: SQL | undefined, range: { from: Date, to: Date }, limit: number) => {
  const rows = await db()
    .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, calls: count(), cost: costSum })
    .from(usage)
    .innerJoin(usersTable, eq(usersTable.id, usage.userId))
    .where(inRange(scope, range))
    .groupBy(usersTable.id, usersTable.name, usersTable.email)
    .orderBy(desc(costSum), desc(count()))
    .limit(limit)
  return rows.map(({ id, name, email, calls, cost }) => ({ user: { id, name, email }, calls, costUsd: fromMicroUsd(cost) }))
}

/** The JSON schema of a `usageBreakdown`, for the routes that return one. */
export const usageBreakdownProperties = {
  from: { type: "string", format: "date-time" },
  to: { type: "string", format: "date-time" },
  costUsd: { type: "number" },
  calls: { type: "number" },
  // calls whose model had no price: their cost isn't in costUsd
  unpricedCalls: { type: "number" },
  byOperation: {
    type: "array",
    items: {
      type: "object",
      properties: {
        operation: { type: "string", enum: Object.values(AI_USAGE_OPERATION) },
        calls: { type: "number" },
        unpricedCalls: { type: "number" },
        inputTokens: { type: "number" },
        outputTokens: { type: "number" },
        costUsd: { type: "number" },
      },
      required: ["operation", "calls", "unpricedCalls", "inputTokens", "outputTokens", "costUsd"],
      additionalProperties: false,
    },
  },
  byDay: {
    type: "array",
    items: {
      type: "object",
      // a UTC day, YYYY-MM-DD; only the days with calls
      properties: { day: { type: "string" }, calls: { type: "number" }, costUsd: { type: "number" } },
      required: ["day", "calls", "costUsd"],
      additionalProperties: false,
    },
  },
} as const

export const usageBreakdownRequired = ["from", "to", "costUsd", "calls", "unpricedCalls", "byOperation", "byDay"] as const

export const userCostSchema = {
  type: "object",
  properties: {
    user: {
      type: "object",
      properties: { id: { type: "number" }, name: { type: "string" }, email: { type: "string" } },
      required: ["id", "name", "email"],
      additionalProperties: false,
    },
    calls: { type: "number" },
    costUsd: { type: "number" },
  },
  required: ["user", "calls", "costUsd"],
  additionalProperties: false,
} as const

/** The body fields of a route taking a range; both optional (this month so far). */
export const rangeBodyProperties = {
  from: { type: "string", format: "date-time" },
  to: { type: "string", format: "date-time" },
} as const
