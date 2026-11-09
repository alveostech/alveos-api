import { aiUsageTable } from "$schemas"
import type { AI_USAGE_OPERATION } from "$types/aiUsage"
import { drizzle } from "$utils/drizzle/instance"

export type AiUsageContext = {
  /** null while an organization is being created: then `creationDraftId` says for which draft */
  organizationId: number | null
  creationDraftId?: number | null
  /** null for background work */
  userId: number | null
  operation: AI_USAGE_OPERATION
}

/**
 * Records one AI call's usage. Never throws and isn't awaited by callers' results: metering must not
 * fail or slow down what it measures. A failed write is logged. Outside any transaction on purpose: the
 * caller's may be over by the time it runs.
 */
export const recordAiUsage = (context: AiUsageContext, usage: { modelId: string, inputTokens: number, outputTokens?: number, audioSeconds?: number }) => {
  void drizzle
    .insert(aiUsageTable)
    .values({ ...context, ...usage })
    .catch((error: unknown) => console.error("Recording AI usage failed", error))
}
