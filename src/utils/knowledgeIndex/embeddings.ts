import { BedrockRuntimeClient, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime"
import env from "$env"
import { KNOWLEDGE_EMBEDDING_DIMENSIONS } from "$types/knowledge"

export type EmbeddingProvider = {
  /** Stored on every chunk: search only compares vectors with the current one. */
  modelId: string
  /** One normalized vector per text, in order, plus the input tokens used (for cost metrics). */
  embed: (texts: string[]) => Promise<{ vectors: number[][], tokens: number }>
}

const normalize = (vector: number[]) => {
  const length = Math.hypot(...vector)
  return length === 0 ? vector : vector.map(value => value / length)
}

/** Runs `fn` on every item with at most `limit` calls in flight, keeping the order of the results. */
const mapWithConcurrency = async<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>) => {
  const results = new Array<R>(items.length)
  let next = 0
  const run = async() => {
    while (next < items.length) {
      const index = next++
      results[index] = await fn(items[index] as T)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run))
  return results
}

const TITAN_MODEL = "amazon.titan-embed-text-v2:0"
// Titan V2 embeds one text per call: a few calls in flight per item stay within Bedrock's rate limits
const BEDROCK_CONCURRENCY = 4

const bedrockProvider = (): EmbeddingProvider => {
  // the SDK retries throttling and temporary errors with growing delays; what still fails is the worker's to retry
  const client = new BedrockRuntimeClient({ region: env.AWS_REGION, maxAttempts: 6, retryMode: "adaptive" })

  const embedOne = async(text: string) => {
    const response = await client.send(new InvokeModelCommand({
      modelId: TITAN_MODEL,
      contentType: "application/json",
      accept: "application/json",
      body: JSON.stringify({ inputText: text, dimensions: KNOWLEDGE_EMBEDDING_DIMENSIONS, normalize: true }),
    }))
    const { embedding, inputTextTokenCount } = JSON.parse(new TextDecoder().decode(response.body)) as {
      embedding: number[]
      inputTextTokenCount: number
    }
    return { vector: normalize(embedding), tokens: inputTextTokenCount }
  }

  return {
    modelId: `${TITAN_MODEL}:${KNOWLEDGE_EMBEDDING_DIMENSIONS}`,
    embed: async texts => {
      const results = await mapWithConcurrency(texts, BEDROCK_CONCURRENCY, embedOne)
      return {
        vectors: results.map(({ vector }) => vector),
        tokens: results.reduce((sum, { tokens }) => sum + tokens, 0),
      }
    },
  }
}

// FNV-1a: a stable 32-bit hash of a word
const hashWord = (word: string) => {
  let hash = 0x811c9dc5
  for (let i = 0; i < word.length; i++) {
    hash ^= word.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/**
 * Local development and tests: no AWS, same vector for the same text. Each word counts in one
 * dimension, so texts sharing words come out close and search behaves plausibly (without synonyms).
 */
const fakeProvider = (): EmbeddingProvider => ({
  modelId: `fake-bag-of-words:${KNOWLEDGE_EMBEDDING_DIMENSIONS}`,
  embed: async texts => {
    let tokens = 0
    const vectors = texts.map(text => {
      const vector = new Float64Array(KNOWLEDGE_EMBEDDING_DIMENSIONS)
      const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
      tokens += words.length
      for (const word of words) {
        const dimension = hashWord(word) % KNOWLEDGE_EMBEDDING_DIMENSIONS
        vector[dimension] = (vector[dimension] ?? 0) + 1
      }
      // an empty text still needs a valid (non-zero) vector for cosine distance
      if (words.length === 0) {
        vector[0] = 1
      }
      return normalize(Array.from(vector))
    })
    return { vectors, tokens }
  },
})

export const embeddingProvider: EmbeddingProvider = env.EMBEDDING_PROVIDER === "bedrock" ? bedrockProvider() : fakeProvider()
