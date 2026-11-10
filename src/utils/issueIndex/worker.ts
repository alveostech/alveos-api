import { createHash } from "crypto"
import { and, desc, eq, isNull, lte, ne, or, sql } from "drizzle-orm"
import { departmentsTable, issueEmbeddingsTable, issuesTable } from "$schemas"
import { db } from "$utils/drizzle"
import { qualified } from "$utils/drizzle/qualified"
import { embeddingProvider } from "$utils/knowledgeIndex/embeddings"
import { normalizeText } from "$utils/knowledgeIndex/extractText"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { recordAiUsage } from "$utils/aiUsage"
import { notInSuspendedOrganization } from "$utils/organizationSuspension"
import service from "$utils/service"

const POLL_INTERVAL_MS = 5_000
// issues looked at per poll; a full batch polls again right away
const BATCH_SIZE = 20
// an issue is one short text: its title and the start of its description
const MAX_TEXT_LENGTH = 2000
// delay before attempt 2, 3, 4, 5; after that, once a day
const RETRY_DELAYS_MS = [60_000, 10 * 60_000, 60 * 60_000, 60 * 60_000]
const GIVE_UP_DELAY_MS = 24 * 60 * 60_000

const departmentsService = service("departments")

const issues = issuesTable
const embeddings = issueEmbeddingsTable

/** The text an issue is embedded from, also what similar-issue searches embed for a new one. */
export const issueText = ({ title, description }: { title: string, description: string }) =>
  normalizeText(`${title}\n\n${description}`).slice(0, MAX_TEXT_LENGTH)

const hashOf = (text: string) => createHash("sha256").update(`${embeddingProvider.modelId}\n${text}`).digest("hex")

/**
 * Issues whose vector is missing or behind: never embedded, changed since (a later updateTimestamp,
 * or another department), or from another model. Most recently changed first, failures after their delay.
 */
const dueIssues = (limit: number) => db()
  .select({
    id: issues.id,
    departmentId: issues.departmentId,
    title: issues.title,
    description: issues.description,
    // as Postgres text: exact to the microsecond, unlike a JS Date, so the row records exactly this version
    version: sql<string>`${issues.updateTimestamp}::text`,
    textHash: embeddings.textHash,
    modelId: embeddings.modelId,
    attempts: embeddings.attempts,
  })
  .from(issues)
  .leftJoin(embeddings, eq(embeddings.issueId, issues.id))
  .where(and(
    or(
      isNull(embeddings.issueId),
      sql`${embeddings.sourceUpdateTimestamp} < ${issues.updateTimestamp}`,
      ne(embeddings.departmentId, issues.departmentId),
      sql`${embeddings.modelId} IS DISTINCT FROM ${embeddingProvider.modelId}`,
    ),
    or(isNull(embeddings.nextAttemptTimestamp), lte(embeddings.nextAttemptTimestamp, new Date())),
    // a blocked organization spends no AI: its issues wait until it's unblocked
    notInSuspendedOrganization(sql`(select ${qualified(departmentsTable.organizationId)} from ${departmentsTable} where ${qualified(departmentsTable.id)} = ${qualified(issues.departmentId)})`),
  ))
  .orderBy(desc(issues.updateTimestamp))
  .limit(limit)

type DueIssue = Awaited<ReturnType<typeof dueIssues>>[number]

const upsert = (issue: DueIssue, values: Partial<typeof embeddings.$inferInsert>) => {
  const row = {
    departmentId: issue.departmentId,
    sourceUpdateTimestamp: sql`${issue.version}::timestamptz`,
    ...values,
  }
  return db()
    .insert(embeddings)
    .values({ issueId: issue.id, ...row } as typeof embeddings.$inferInsert)
    .onConflictDoUpdate({ target: embeddings.issueId, set: row })
}

/**
 * Brings one batch of issues up to date: an unchanged text only records the new version, a changed one
 * is embedded. If the embedding fails, the batch is retried with a growing delay. Resolves to how many it took.
 */
export const indexDueIssues = async(limit = BATCH_SIZE) => {
  const due = await dueIssues(limit)
  const toEmbed: { issue: DueIssue, text: string, hash: string }[] = []

  for (const issue of due) {
    const text = issueText(issue)
    const hash = hashOf(text)
    if (hash === issue.textHash && issue.modelId === embeddingProvider.modelId) {
      await upsert(issue, { attempts: 0, nextAttemptTimestamp: null })
    } else {
      toEmbed.push({ issue, text, hash })
    }
  }

  // embedded per organization, so each one's usage is metered to it
  const departments = toEmbed.length === 0
    ? []
    : await departmentsService.list({ where: { id: { in: [...new Set(toEmbed.map(({ issue }) => issue.departmentId))] } }, columns: { id: true, organizationId: true } })
  const organizationOf = new Map(departments.map(({ id, organizationId }) => [id, organizationId]))
  const byOrganization = new Map<number, typeof toEmbed>()
  for (const entry of toEmbed) {
    const organizationId = organizationOf.get(entry.issue.departmentId)
    if (organizationId !== undefined) {
      byOrganization.set(organizationId, [...byOrganization.get(organizationId) ?? [], entry])
    }
  }

  for (const [organizationId, group] of byOrganization) {
    try {
      const { vectors, tokens } = await embeddingProvider.embed(group.map(({ text }) => text))
      recordAiUsage({ organizationId, userId: null, operation: AI_USAGE_OPERATION.ISSUE_INDEXING }, { modelId: embeddingProvider.modelId, inputTokens: tokens })
      for (const [i, { issue, hash }] of group.entries()) {
        await upsert(issue, {
          embedding: vectors[i],
          modelId: embeddingProvider.modelId,
          textHash: hash,
          attempts: 0,
          nextAttemptTimestamp: null,
        })
      }
    } catch (error) {
      console.error(`Issue indexing failed for ${group.length} issues`, error)
      for (const { issue } of group) {
        const attempts = (issue.attempts ?? 0) + 1
        const delay = RETRY_DELAYS_MS[attempts - 1] ?? GIVE_UP_DELAY_MS
        // the version stays behind, so the issue is due again once the delay is over
        await db()
          .insert(embeddings)
          .values({ issueId: issue.id, departmentId: issue.departmentId, sourceUpdateTimestamp: new Date(0), attempts, nextAttemptTimestamp: new Date(Date.now() + delay) })
          .onConflictDoUpdate({ target: embeddings.issueId, set: { attempts, nextAttemptTimestamp: new Date(Date.now() + delay) } })
      }
    }
  }

  return due.length
}

/** Polls for issues to (re)embed every few seconds, inside the API process; never keeps the process alive. */
export const startIssueIndexing = () => {
  const poll = async() => {
    let taken = 0
    try {
      taken = await indexDueIssues()
    } catch (error) {
      console.error("Issue indexing poll failed", error)
    }
    setTimeout(() => void poll(), taken === BATCH_SIZE ? 0 : POLL_INTERVAL_MS).unref()
  }
  void poll()
}
