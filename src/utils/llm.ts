import Anthropic from "@anthropic-ai/sdk"
import env from "$env"
import { type AiUsageContext, recordAiUsage } from "$utils/aiUsage"

/** The language model is turned off (LLM_PROVIDER=none) or didn't answer usably: routes answer 503. */
export class LlmUnavailableError extends Error {}

export const llmEnabled = env.LLM_PROVIDER === "anthropic"

const client = llmEnabled
  ? new Anthropic({
    baseURL: env.ANTHROPIC_BASE_URL,
    // the local proxy doesn't check it, but the SDK wants one
    apiKey: env.ANTHROPIC_API_KEY ?? "local-proxy",
    // the proxy runs the CLI: a long source can take a couple of minutes
    timeout: 5 * 60 * 1000,
    maxRetries: 1,
  })
  : null

type LlmRequest = {
  system: string
  /** The user turn: the data to work on, then what to do with it. */
  prompt: string
  usage: AiUsageContext
  maxTokens?: number
}

const complete = async({ system, prompt, usage, maxTokens = 16000 }: LlmRequest, schema?: Record<string, unknown>) => {
  if (!client) {
    throw new LlmUnavailableError("The language model is turned off")
  }
  let response: Anthropic.Message
  try {
    response = await client.messages.create({
      model: env.LLM_MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: prompt }],
      ...schema && { output_config: { format: { type: "json_schema", schema } } },
    })
  } catch (error) {
    console.error("Language model call failed", error)
    throw new LlmUnavailableError("The language model didn't answer")
  }
  recordAiUsage(usage, { modelId: response.model, inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens })

  if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") {
    throw new LlmUnavailableError(`The language model stopped early (${response.stop_reason})`)
  }
  return response.content.flatMap(block => block.type === "text" ? [block.text] : []).join("")
}

/** Markdown or plain text, as the system prompt asks. */
export const generateText = (request: LlmRequest) => complete(request)

/**
 * Like `generateText`, with each piece of text passed to `onText` as the model writes it. Resolves to the
 * whole text. `signal` stops the generation, e.g. when the person closes the page.
 */
export const streamText = async({ system, prompt, usage, maxTokens = 16000 }: LlmRequest, onText: (delta: string) => void, signal?: AbortSignal) => {
  if (!client) {
    throw new LlmUnavailableError("The language model is turned off")
  }
  let response: Anthropic.Message
  try {
    const stream = client.messages.stream({
      model: env.LLM_MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: prompt }],
    }, { signal })
    stream.on("text", onText)
    response = await stream.finalMessage()
  } catch (error) {
    console.error("Language model stream failed", error)
    throw new LlmUnavailableError("The language model didn't answer")
  }
  recordAiUsage(usage, { modelId: response.model, inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens })

  if (response.stop_reason === "refusal") {
    throw new LlmUnavailableError("The language model stopped early (refusal)")
  }
  return response.content.flatMap(block => block.type === "text" ? [block.text] : []).join("")
}

/**
 * An object matching `schema` (JSON Schema: every object with `required` and `additionalProperties: false`).
 * The shape is checked by the model's structured output, not here: callers still validate ids and values.
 */
export const generateJson = async<T>(request: LlmRequest, schema: Record<string, unknown>) => {
  const text = await complete(request, schema)
  try {
    return JSON.parse(text) as T
  } catch {
    throw new LlmUnavailableError("The language model answered with invalid JSON")
  }
}
