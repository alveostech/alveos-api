import { desc, eq } from "drizzle-orm"
import { aiModelPricesTable } from "$schemas"
import { drizzle } from "$utils/drizzle/instance"

export type AiModelPrice = {
  inputMicroUsdPerMTok: number
  outputMicroUsdPerMTok: number
  audioMicroUsdPerMinute: number | null
}

export type AiUsageAmounts = { inputTokens: number, outputTokens?: number, audioSeconds?: number }

// A model's current price (null: not priced), per model. Every AI call reads it: cleared when a price is saved
const cache = new Map<string, Promise<AiModelPrice | null>>()

/**
 * A model's current price: its latest row. Outside any transaction, like the usage row it prices.
 * A failed read isn't cached, so the next call tries again.
 */
export const currentModelPrice = (modelId: string) => {
  const cached = cache.get(modelId)
  if (cached) {
    return cached
  }

  const price = drizzle
    .select({
      inputMicroUsdPerMTok: aiModelPricesTable.inputMicroUsdPerMTok,
      outputMicroUsdPerMTok: aiModelPricesTable.outputMicroUsdPerMTok,
      audioMicroUsdPerMinute: aiModelPricesTable.audioMicroUsdPerMinute,
    })
    .from(aiModelPricesTable)
    .where(eq(aiModelPricesTable.modelId, modelId))
    .orderBy(desc(aiModelPricesTable.creationTimestamp), desc(aiModelPricesTable.id))
    .limit(1)
    .then(([row]) => row ?? null)
  price.catch(() => cache.delete(modelId))
  cache.set(modelId, price)
  return price
}

/** Forgets the cached prices: a saved price applies to the next call. */
export const clearModelPriceCache = () => cache.clear()

/**
 * What a call cost in micro-USD, rounded. Null when it can't be priced: audio without a price by the minute.
 * Tokens and audio add up (a model can bill both).
 */
export const costMicroUsd = (price: AiModelPrice, { inputTokens, outputTokens = 0, audioSeconds }: AiUsageAmounts) => {
  // USD per million tokens times tokens is micro-USD
  let cost = inputTokens * price.inputMicroUsdPerMTok / 1_000_000 + outputTokens * price.outputMicroUsdPerMTok / 1_000_000
  if (audioSeconds) {
    if (price.audioMicroUsdPerMinute === null) {
      return null
    }
    cost += audioSeconds / 60 * price.audioMicroUsdPerMinute
  }
  return Math.round(cost)
}

/** USD (as the staff types it) to micro-USD (as it's stored), and back. */
export const toMicroUsd = (usd: number) => Math.round(usd * 1_000_000)
export const fromMicroUsd = (microUsd: number) => microUsd / 1_000_000
