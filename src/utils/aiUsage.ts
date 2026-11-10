import { aiUsageTable } from "$schemas"
import type { AI_USAGE_OPERATION } from "$types/aiUsage"
import { type AiUsageAmounts, costMicroUsd, currentModelPrice } from "$utils/aiPrices"
import { drizzle } from "$utils/drizzle/instance"

export type AiUsageContext = {
  /** null while an organization is being created: then `creationDraftId` says for which draft */
  organizationId: number | null
  creationDraftId?: number | null
  /** null for background work */
  userId: number | null
  operation: AI_USAGE_OPERATION
}

/** The cost of a call at its model's current price; null when the model isn't priced or the price can't be read. */
const priceUsage = async(modelId: string, usage: AiUsageAmounts) => {
  try {
    const price = await currentModelPrice(modelId)
    return price ? costMicroUsd(price, usage) : null
  } catch (error) {
    console.error("Reading an AI model's price failed", error)
    return null
  }
}

/**
 * Records one AI call's usage, and its cost at the model's current price. Never throws and isn't awaited
 * by callers' results: metering must not fail or slow down what it measures. A failed write is logged.
 * Outside any transaction on purpose: the caller's may be over by the time it runs.
 */
export const recordAiUsage = (context: AiUsageContext, usage: { modelId: string } & AiUsageAmounts) => {
  void priceUsage(usage.modelId, usage)
    .then(cost => drizzle.insert(aiUsageTable).values({ ...context, ...usage, costMicroUsd: cost }))
    .catch((error: unknown) => console.error("Recording AI usage failed", error))
}
