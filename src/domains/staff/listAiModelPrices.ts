import { count, isNull, sql } from "drizzle-orm"
import { type AiModelPriceSchema, aiUsageTable } from "$schemas"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fromMicroUsd } from "$utils/aiPrices"
import { requireRole } from "$utils/auth/securityHook"
import { db } from "$utils/drizzle"
import service from "$utils/service"

const aiModelPricesService = service("aiModelPrices")

// one price of a model, in USD; its author is null once their account is deleted
export const AI_MODEL_PRICE_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "number" },
    inputUsdPerMTok: { type: "number" },
    outputUsdPerMTok: { type: "number" },
    audioUsdPerMinute: { type: ["number", "null"] },
    author: {
      anyOf: [
        { type: "object", properties: { id: { type: "number" }, name: { type: "string" } }, required: ["id", "name"], additionalProperties: false },
        { type: "null" },
      ],
    },
    creationTimestamp: { type: "string", format: "date-time" },
  },
  required: ["id", "inputUsdPerMTok", "outputUsdPerMTok", "audioUsdPerMinute", "author", "creationTimestamp"],
  additionalProperties: false,
} as const

/** A price row as the dashboard reads it: in USD. */
export const priceView = (price: AiModelPriceSchema & { author?: { id: number, name: string } | null }) => ({
  id: price.id,
  inputUsdPerMTok: fromMicroUsd(price.inputMicroUsdPerMTok),
  outputUsdPerMTok: fromMicroUsd(price.outputMicroUsdPerMTok),
  audioUsdPerMinute: price.audioMicroUsdPerMinute === null ? null : fromMicroUsd(price.audioMicroUsdPerMinute),
  author: price.author ?? null,
  creationTimestamp: price.creationTimestamp.toISOString(),
})

/**
 * Every model the staff priced or the platform used: its current price (null: not priced yet), its past
 * prices, newest first, and its calls still without a cost. Not paginated: a handful of models.
 */
export const listAiModelPrices = async() => {
  const [prices, usage] = await Promise.all([
    aiModelPricesService.list({
      with: { author: { columns: { id: true, name: true } } },
    }),
    db()
      .select({
        modelId: aiUsageTable.modelId,
        calls: count(),
        unpricedCalls: sql<number>`count(*) filter (where ${isNull(aiUsageTable.costMicroUsd)})`.mapWith(Number),
      })
      .from(aiUsageTable)
      .groupBy(aiUsageTable.modelId),
  ])

  const modelIds = [...new Set([...prices.map(price => price.modelId), ...usage.map(row => row.modelId)])].sort()

  return modelIds.map(modelId => {
    // newest first, as the service orders them
    const history = prices
      .filter(price => price.modelId === modelId)
      .map(priceView)
    const used = usage.find(row => row.modelId === modelId)
    return {
      modelId,
      price: history[0] ?? null,
      history,
      calls: used?.calls ?? 0,
      unpricedCalls: used?.unpricedCalls ?? 0,
    }
  })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/ai-model-prices/list",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "listAiModelPrices",
      summary: "Get every AI model's price, and the models used without one",
      body: { type: "object", properties: {}, additionalProperties: false },
      response: {
        200: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  modelId: { type: "string" },
                  // the current price; null for a model used but never priced
                  price: { anyOf: [AI_MODEL_PRICE_SCHEMA, { type: "null" }] },
                  // every price the model had, newest first (the current one included)
                  history: { type: "array", items: AI_MODEL_PRICE_SCHEMA },
                  calls: { type: "number" },
                  // calls recorded while the model had no price: their cost is unknown
                  unpricedCalls: { type: "number" },
                },
                required: ["modelId", "price", "history", "calls", "unpricedCalls"],
                additionalProperties: false,
              },
            },
          },
          required: ["items"],
          additionalProperties: false,
        },
      },
    },
    handler: async(_req, reply) => reply.send({ items: await listAiModelPrices() }),
  })
}
