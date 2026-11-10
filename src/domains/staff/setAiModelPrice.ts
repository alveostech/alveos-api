import { and, eq, isNull, or, sql } from "drizzle-orm"
import { AI_MODEL_PRICE_SCHEMA, priceView } from "./listAiModelPrices"
import { aiUsageTable } from "$schemas"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { STAFF_AUDIT_ACTION } from "$types/staff"
import { clearModelPriceCache, toMicroUsd } from "$utils/aiPrices"
import { requireRole } from "$utils/auth/securityHook"
import { db, transaction } from "$utils/drizzle"
import service from "$utils/service"
import { recordStaffAction } from "$utils/staffAudit"

const aiModelPricesService = service("aiModelPrices")

// Above any real model's price: keeps a typo from overflowing the stored micro-USD
const MAX_USD_PER_MTOK = 1000
const MAX_USD_PER_MINUTE = 100

type SetAiModelPriceInput = {
  actorId: number
  modelId: string
  inputUsdPerMTok: number
  outputUsdPerMTok: number
  audioUsdPerMinute?: number | null
}

/**
 * Sets a model's price from now on: a new row, the previous one kept as history. Calls already priced keep
 * their cost. The model's calls recorded without a price get one now, at this price: they had no cost to keep.
 */
export const setAiModelPrice = async({ actorId, modelId, inputUsdPerMTok, outputUsdPerMTok, audioUsdPerMinute = null }: SetAiModelPriceInput) => {
  const after = {
    inputMicroUsdPerMTok: toMicroUsd(inputUsdPerMTok),
    outputMicroUsdPerMTok: toMicroUsd(outputUsdPerMTok),
    audioMicroUsdPerMinute: audioUsdPerMinute === null ? null : toMicroUsd(audioUsdPerMinute),
  }

  const { price, pricedCalls } = await transaction(async() => {
    const [current] = await aiModelPricesService.list({ where: { modelId }, limit: 1 })
    const before = current
      ? { inputMicroUsdPerMTok: current.inputMicroUsdPerMTok, outputMicroUsdPerMTok: current.outputMicroUsdPerMTok, audioMicroUsdPerMinute: current.audioMicroUsdPerMinute }
      : null

    const inserted = await aiModelPricesService.insert({ modelId, ...after, authorId: actorId })
    await recordStaffAction({ actorId, action: STAFF_AUDIT_ACTION.AI_MODEL_PRICE_SET, details: { modelId, before, after } })

    // audio can only be priced by the minute: without that price, a transcription's cost stays unknown
    const usage = aiUsageTable
    const audioCost = after.audioMicroUsdPerMinute === null
      ? sql`0`
      : sql`coalesce(${usage.audioSeconds}, 0) / 60.0 * ${after.audioMicroUsdPerMinute}`
    const filled = await db()
      .update(usage)
      .set({
        costMicroUsd: sql`round(${usage.inputTokens}::numeric * ${after.inputMicroUsdPerMTok} / 1000000 + ${usage.outputTokens}::numeric * ${after.outputMicroUsdPerMTok} / 1000000 + ${audioCost})`,
      })
      .where(and(
        eq(usage.modelId, modelId),
        isNull(usage.costMicroUsd),
        after.audioMicroUsdPerMinute === null ? or(isNull(usage.audioSeconds), eq(usage.audioSeconds, 0)) : undefined,
      ))
      .returning({ id: usage.id })

    return { price: inserted, pricedCalls: filled.length }
  })

  // after the commit: the next call reads the new price
  clearModelPriceCache()

  const author = await service("users").get(actorId)
  return { modelId, price: priceView({ ...price, author: author ? { id: author.id, name: author.name } : null }), pricedCalls }
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/ai-model-prices/set",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "setAiModelPrice",
      summary: "Set an AI model's price from now on",
      description: "Calls already priced keep their cost. The model's calls recorded without a price are priced at this one.",
      body: {
        type: "object",
        properties: {
          modelId: { type: "string", minLength: 1, maxLength: 255 },
          inputUsdPerMTok: { type: "number", minimum: 0, maximum: MAX_USD_PER_MTOK },
          outputUsdPerMTok: { type: "number", minimum: 0, maximum: MAX_USD_PER_MTOK },
          // only for a transcription model; null or left out for the others
          audioUsdPerMinute: { type: ["number", "null"], minimum: 0, maximum: MAX_USD_PER_MINUTE },
        },
        required: ["modelId", "inputUsdPerMTok", "outputUsdPerMTok"],
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            modelId: { type: "string" },
            price: AI_MODEL_PRICE_SCHEMA,
            // the model's calls that had no cost and got one at this price
            pricedCalls: { type: "number" },
          },
          required: ["modelId", "price", "pricedCalls"],
          additionalProperties: false,
        },
      },
    },
    handler: async(req, reply) => reply.send(await setAiModelPrice({ actorId: req.user?.id ?? 0, ...req.body, modelId: req.body.modelId.trim() })),
  })
}
