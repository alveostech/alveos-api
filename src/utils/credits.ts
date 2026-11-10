import { and, count, eq, gte, isNull, ne, sql, sum } from "drizzle-orm"
import { CREDIT_MICRO_USD } from "$config/credits"
import { aiUsageTable, creditGrantsTable, organizationsTable } from "$schemas"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { drizzle } from "$utils/drizzle/instance"

/** The first day of `now`'s month, UTC: the period credits are counted over, like AI usage. */
const monthStart = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))

/** Credits, to the hundredth: what the dashboard shows. */
const roundCredits = (credits: number) => Math.round(credits * 100) / 100

/**
 * An organization's AI credits this month: its plan, the month's top-ups, what it used (its AI cost over
 * CREDIT_MICRO_USD, the staff's previews left out) and what's left. `limitCredits` is null when nothing stops
 * it: no monthly allowance set, or overage on with no cap. Calls of an unpriced model cost nothing yet.
 * Outside any transaction, like the model calls it gates. Null for an organization that doesn't exist.
 */
export const getOrganizationCredits = async(organizationId: number, now = new Date()) => {
  const since = monthStart(now)
  const [[organization], [grants], [usage]] = await Promise.all([
    drizzle
      .select({
        monthlyCredits: organizationsTable.monthlyCredits,
        overageEnabled: organizationsTable.overageEnabled,
        overageCapCredits: organizationsTable.overageCapCredits,
      })
      .from(organizationsTable)
      .where(eq(organizationsTable.id, organizationId)),
    drizzle
      .select({ credits: sum(creditGrantsTable.credits).mapWith(Number) })
      .from(creditGrantsTable)
      .where(and(eq(creditGrantsTable.organizationId, organizationId), gte(creditGrantsTable.creationTimestamp, since))),
    drizzle
      .select({
        cost: sql<number>`coalesce(sum(${aiUsageTable.costMicroUsd}), 0)`.mapWith(Number),
        unpricedCalls: count(sql`case when ${isNull(aiUsageTable.costMicroUsd)} then 1 end`),
      })
      .from(aiUsageTable)
      .where(and(
        eq(aiUsageTable.organizationId, organizationId),
        gte(aiUsageTable.creationTimestamp, since),
        // internal cost, never the organization's
        ne(aiUsageTable.operation, AI_USAGE_OPERATION.PROMPT_PREVIEW),
      )),
  ])
  if (!organization) {
    return null
  }

  const { monthlyCredits, overageEnabled, overageCapCredits } = organization
  const grantedCredits = grants?.credits ?? 0
  const usedCredits = roundCredits((usage?.cost ?? 0) / CREDIT_MICRO_USD)
  const includedCredits = monthlyCredits === null ? null : monthlyCredits + grantedCredits
  const limitCredits = includedCredits === null || (overageEnabled && overageCapCredits === null)
    ? null
    : includedCredits + (overageEnabled ? overageCapCredits ?? 0 : 0)

  return {
    since: since.toISOString(),
    monthlyCredits,
    grantedCredits,
    overageEnabled,
    overageCapCredits,
    usedCredits,
    // the allowance and the month's top-ups; null without an allowance
    includedCredits,
    limitCredits,
    remainingCredits: limitCredits === null ? null : roundCredits(Math.max(0, limitCredits - usedCredits)),
    // used past the allowance and top-ups, into overage
    overageCredits: includedCredits === null ? 0 : roundCredits(Math.max(0, usedCredits - includedCredits)),
    exhausted: limitCredits !== null && usedCredits >= limitCredits,
    unpricedCalls: usage?.unpricedCalls ?? 0,
  }
}

// Every user-triggered model call asks: an organization running out shows on the next calls within this
const CACHE_MS = 30_000

const cache = new Map<number, { exhausted: Promise<boolean>, until: number }>()

/** Whether the organization has used every credit it may this month. A failed read says no: credits never break the app. */
export const areCreditsExhausted = (organizationId: number) => {
  const now = Date.now()
  const cached = cache.get(organizationId)
  if (cached && cached.until > now) {
    return cached.exhausted
  }
  const exhausted = getOrganizationCredits(organizationId)
    .then(credits => credits?.exhausted ?? false)
    .catch((error: unknown) => {
      console.error(`Reading the credits of organization ${organizationId} failed`, error)
      cache.delete(organizationId)
      return false
    })
  cache.set(organizationId, { exhausted, until: now + CACHE_MS })
  return exhausted
}

/** Forgets what's cached about an organization's credits: its plan changed, or it got a top-up. */
export const forgetOrganizationCredits = (organizationId: number) => cache.delete(organizationId)

/**
 * The calls a person asks for, refused once credits run out. Background work (indexing, searches) keeps
 * going and keeps counting, or search would quietly break.
 */
export const CREDIT_GATED_OPERATIONS: AI_USAGE_OPERATION[] = [
  AI_USAGE_OPERATION.ASSISTANT,
  AI_USAGE_OPERATION.REPLY_DRAFT,
  AI_USAGE_OPERATION.ARTICLE_DRAFT,
  AI_USAGE_OPERATION.SOURCE_REVIEW,
  AI_USAGE_OPERATION.TRANSCRIPTION,
  AI_USAGE_OPERATION.CREATION_DRAFT,
]
