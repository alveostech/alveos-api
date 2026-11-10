import Anthropic from "@anthropic-ai/sdk"
import env from "$env"
import { type AiUsageContext, recordAiUsage } from "$utils/aiUsage"
import { CREDIT_GATED_OPERATIONS, areCreditsExhausted } from "$utils/credits"
import { isOrganizationSuspended } from "$utils/organizationSuspension"
import { currentPromptPreview } from "$utils/prompts"

/** The language model is turned off (LLM_PROVIDER=none) or didn't answer usably: routes answer 503. */
export class LlmUnavailableError extends Error {}

/** The organization is blocked by the staff: it spends no AI. Handled like the model being off. */
export class OrganizationSuspendedError extends LlmUnavailableError {}

/** The organization used every AI credit it may this month: a call a person asks for is refused. Handled like the model being off. */
export class CreditsExhaustedError extends LlmUnavailableError {}

/** Why a streamed answer stopped, for the app to say so: out of credits, the model not there, or anything else. */
export const streamFailure = (error: unknown): "credits" | "unavailable" | "failed" =>
  error instanceof CreditsExhaustedError ? "credits" : error instanceof LlmUnavailableError ? "unavailable" : "failed"

/** A route's answer to a model call that couldn't be made: 402 CREDITS_EXHAUSTED out of credits, 503 otherwise. */
export const llmRefusal = (error: LlmUnavailableError, message = error.message) => error instanceof CreditsExhaustedError
  ? { status: 402 as const, body: { message: error.message, reason: "CREDITS_EXHAUSTED" } }
  : { status: 503 as const, body: { message } }

/** The 402 a route answers when the organization is out of AI credits. */
export const creditsExhaustedSchema = {
  type: "object",
  properties: { message: { type: "string" }, reason: { type: "string", enum: ["CREDITS_EXHAUSTED"] } },
  required: ["message", "reason"],
  additionalProperties: false,
} as const

/**
 * A blocked organization never reaches the model, whatever asks (a route, a job, Alvy); one out of credits
 * not for what a person asks (background work keeps going). The staff's previews are internal cost.
 */
const refuseSuspended = async({ organizationId, operation }: AiUsageContext) => {
  if (organizationId === null) {
    return
  }
  if (await isOrganizationSuspended(organizationId)) {
    throw new OrganizationSuspendedError(`Organization ${organizationId} is suspended`)
  }
  if (!currentPromptPreview() && CREDIT_GATED_OPERATIONS.includes(operation) && await areCreditsExhausted(organizationId)) {
    throw new CreditsExhaustedError(`Organization ${organizationId} has no AI credits left this month`)
  }
}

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

/** An image the model sees with the prompt, as base64. */
export type LlmImage = { mediaType: "image/png" | "image/jpeg" | "image/gif" | "image/webp", data: string }

type LlmRequest = {
  system: string
  /** The user turn: the data to work on, then what to do with it. */
  prompt: string
  /** Seen before the prompt, which can refer to them. */
  images?: LlmImage[]
  usage: AiUsageContext
  maxTokens?: number
}

const userContent = ({ prompt, images = [] }: LlmRequest): Anthropic.MessageParam["content"] => images.length === 0
  ? prompt
  : [
    ...images.map(image => ({ type: "image" as const, source: { type: "base64" as const, media_type: image.mediaType, data: image.data } })),
    { type: "text" as const, text: prompt },
  ]

const complete = async(request: LlmRequest, schema?: Record<string, unknown>) => {
  if (!client) {
    throw new LlmUnavailableError("The language model is turned off")
  }
  await refuseSuspended(request.usage)
  const { system, usage, maxTokens = 16000 } = request
  let response: Anthropic.Message
  try {
    response = await client.messages.create({
      model: env.LLM_MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: userContent(request) }],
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

/** A tool the model can call; `run` gets the input the model wrote, still to be validated. */
export type LlmTool = {
  definition: Anthropic.Tool
  /** The text goes back to the model; `isError` tells it the call didn't work, so it can recover. */
  run: (input: unknown) => Promise<{ content: string, isError?: boolean }>
}

// a question rarely needs more: past it, the model answers with what it found
const DEFAULT_MAX_TOOL_ROUNDS = 8

const CACHED = { type: "ephemeral" } as const

/**
 * The messages with a cache breakpoint on their last block: the next round (which only appends to them)
 * reads all of it from the cache instead of paying for it again.
 */
const withCacheBreakpoint = (messages: Anthropic.MessageParam[]): Anthropic.MessageParam[] => {
  const last = messages.at(-1)
  // only user turns here (the question, then tool results): the next round appends after them
  if (last?.role !== "user") {
    return messages
  }
  const blocks: Anthropic.ContentBlockParam[] = typeof last.content === "string" ? [{ type: "text", text: last.content }] : [...last.content]
  const end = blocks.at(-1)
  if (!end || end.type === "thinking" || end.type === "redacted_thinking") {
    return messages
  }
  blocks[blocks.length - 1] = { ...end, cache_control: CACHED }
  return [...messages.slice(0, -1), { role: "user", content: blocks }]
}

const runTool = async(tools: LlmTool[], block: Anthropic.ToolUseBlock): Promise<Anthropic.ToolResultBlockParam> => {
  const tool = tools.find(({ definition }) => definition.name === block.name)
  if (!tool) {
    return { type: "tool_result", tool_use_id: block.id, content: `Unknown tool ${block.name}`, is_error: true }
  }
  try {
    const { content, isError } = await tool.run(block.input)
    return { type: "tool_result", tool_use_id: block.id, content, ...isError && { is_error: true } }
  } catch (error) {
    console.error(`Assistant tool ${block.name} failed`, error)
    return { type: "tool_result", tool_use_id: block.id, content: "The tool failed: try another way or tell the person", is_error: true }
  }
}

/**
 * An answer with tools the model can call before it answers: each round's text goes to `onText` as
 * it's written, `onToolCall` hears each call before it runs. Resolves to the whole text of every
 * round. `signal` stops it, e.g. when the person closes the page. Usage is recorded for each round.
 */
export const streamTextWithTools = async(
  request: LlmRequest & { tools: LlmTool[], maxRounds?: number },
  { onText, onToolCall }: { onText: (delta: string) => void, onToolCall?: (name: string, input: unknown) => void },
  signal?: AbortSignal,
) => {
  if (!client) {
    throw new LlmUnavailableError("The language model is turned off")
  }
  await refuseSuspended(request.usage)
  const { system, usage, tools, maxTokens = 16000, maxRounds = DEFAULT_MAX_TOOL_ROUNDS } = request
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: userContent(request) }]
  const texts: string[] = []

  for (let round = 1; ; round++) {
    // a new round's text starts a new paragraph of the answer
    let started = false
    let response: Anthropic.Message
    try {
      const stream = client.messages.stream({
        model: env.LLM_MODEL,
        max_tokens: maxTokens,
        // tools then system: the same for every question, so cached once for all of them
        system: [{ type: "text", text: system, cache_control: CACHED }],
        messages: withCacheBreakpoint(messages),
        tools: tools.map(({ definition }) => definition),
        // the last round must answer
        ...round >= maxRounds && { tool_choice: { type: "none" as const } },
      }, { signal })
      stream.on("text", delta => {
        if (!started && texts.length > 0) {
          onText("\n\n")
        }
        started = true
        onText(delta)
      })
      response = await stream.finalMessage()
    } catch (error) {
      // stopped on purpose (the person stopped it, or left a quick question): nothing went wrong
      if (!signal?.aborted) {
        console.error("Language model stream failed", error)
      }
      throw new LlmUnavailableError("The language model didn't answer")
    }
    recordAiUsage(usage, { modelId: response.model, inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens })

    if (response.stop_reason === "refusal") {
      throw new LlmUnavailableError("The language model stopped early (refusal)")
    }
    // a tool input cut off here would run truncated
    if (response.stop_reason === "max_tokens") {
      throw new LlmUnavailableError("The language model stopped early (max_tokens)")
    }
    const text = response.content.flatMap(block => block.type === "text" ? [block.text] : []).join("")
    if (text) {
      texts.push(text)
    }

    const calls = response.content.filter((block): block is Anthropic.ToolUseBlock => block.type === "tool_use")
    if (response.stop_reason !== "tool_use" || calls.length === 0) {
      return texts.join("\n\n")
    }

    messages.push({ role: "assistant", content: response.content })
    calls.forEach(call => onToolCall?.(call.name, call.input))
    // all results in one message: splitting them discourages parallel calls
    messages.push({ role: "user", content: await Promise.all(calls.map(call => runTool(tools, call))) })
  }
}
