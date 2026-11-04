/**
 * Local stand-in for the Claude Messages API: answers `POST /v1/messages` by running the Claude Code CLI
 * (`claude -p`) with the developer's own login. No API key and no AWS needed. Local development only.
 *
 * Supported: `system`, text `messages`, `max_tokens` (ignored), `output_config.format` json_schema
 * (passed as `--json-schema`) and `stream: true` (the CLI's own stream events, sent as SSE). Tools, images
 * and thinking are not.
 *
 * Run: `pnpm claude-proxy` (port CLAUDE_PROXY_PORT, default 8787), then set LLM_PROVIDER=anthropic and
 * ANTHROPIC_BASE_URL=http://localhost:8787 in the API's .env.
 */
import { spawn } from "node:child_process"
import { randomUUID } from "node:crypto"
import { createServer, type IncomingMessage, type ServerResponse } from "node:http"

const PORT = Number(process.env.CLAUDE_PROXY_PORT ?? 8787)
const CLAUDE_BIN = process.env.CLAUDE_BIN ?? "claude"

// other block types (images, tool results) are dropped
type ContentBlock = { type: string, text?: string }
type MessageParam = { role: "user" | "assistant", content: string | ContentBlock[] }
type MessagesRequest = {
  model: string
  system?: string | ContentBlock[]
  messages: MessageParam[]
  output_config?: { format?: { type: "json_schema", schema: unknown } }
  stream?: boolean
}

type CliResult = {
  is_error: boolean
  result?: string
  structured_output?: unknown
  usage?: { input_tokens?: number, cache_creation_input_tokens?: number, cache_read_input_tokens?: number, output_tokens?: number }
}

const textOf = (content: string | ContentBlock[] | undefined) =>
  typeof content === "string" ? content : (content ?? []).flatMap(block => block.type === "text" && block.text ? [block.text] : []).join("\n\n")

/** The CLI takes one prompt: earlier turns are written out as a transcript before the last user message. */
const promptOf = (messages: MessageParam[]) => {
  if (messages.length === 1) {
    return textOf(messages[0]?.content)
  }
  return messages.map(message => `<${message.role}>\n${textOf(message.content)}\n</${message.role}>`).join("\n\n")
}

const cliArgs = (request: MessagesRequest, stream: boolean) => {
  const args = [
    "-p",
    ...stream ? ["--output-format", "stream-json", "--include-partial-messages", "--verbose"] : ["--output-format", "json"],
    "--no-session-persistence",
    "--tools", "",
    "--model", request.model,
    "--system-prompt", textOf(request.system) || "You are a helpful assistant.",
  ]
  const schema = request.output_config?.format?.schema
  if (schema) {
    args.push("--json-schema", JSON.stringify(schema))
  }
  return args
}

const runClaude = (request: MessagesRequest) => new Promise<CliResult>((resolve, reject) => {
  const child = spawn(CLAUDE_BIN, cliArgs(request, false), { stdio: ["pipe", "pipe", "pipe"] })
  let stdout = ""
  let stderr = ""
  child.stdout.on("data", (chunk: Buffer) => {
    stdout += chunk.toString()
  })
  child.stderr.on("data", (chunk: Buffer) => {
    stderr += chunk.toString()
  })
  child.on("error", reject)
  child.on("close", code => {
    try {
      resolve(JSON.parse(stdout) as CliResult)
    } catch {
      reject(new Error(`claude exited with ${code}: ${stderr || stdout}`.slice(0, 2000)))
    }
  })
  child.stdin.end(promptOf(request.messages))
})

/**
 * Streams the answer as the Messages API does: the CLI prints one JSON object per line, and its
 * `stream_event`s are the API's own events (message_start, content_block_delta…), sent on as SSE.
 */
const streamClaude = (request: MessagesRequest, res: ServerResponse) => new Promise<void>(resolve => {
  const child = spawn(CLAUDE_BIN, cliArgs(request, true), { stdio: ["pipe", "pipe", "pipe"] })
  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive" })
  const send = (type: string, data: unknown) => res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`)

  let buffered = ""
  let stderr = ""
  let stopped = false
  child.stdout.on("data", (chunk: Buffer) => {
    buffered += chunk.toString()
    const lines = buffered.split("\n")
    buffered = lines.pop() ?? ""
    for (const line of lines) {
      let parsed: { type?: string, event?: { type: string }, is_error?: boolean, result?: string }
      try {
        parsed = JSON.parse(line) as typeof parsed
      } catch {
        continue
      }
      if (parsed.type === "stream_event" && parsed.event) {
        send(parsed.event.type, parsed.event)
        stopped ||= parsed.event.type === "message_stop"
      } else if (parsed.type === "result" && parsed.is_error) {
        send("error", { type: "error", error: { type: "api_error", message: parsed.result ?? "claude failed" } })
      }
    }
  })
  child.stderr.on("data", (chunk: Buffer) => {
    stderr += chunk.toString()
  })
  // the API's client went away: no need to keep generating
  res.on("close", () => child.kill())
  child.on("close", () => {
    if (!stopped) {
      send("error", { type: "error", error: { type: "api_error", message: stderr.slice(0, 2000) || "claude stopped early" } })
    }
    res.end()
    resolve()
  })
  child.stdin.end(promptOf(request.messages))
})

const readBody = async(req: IncomingMessage) => {
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(chunk as Buffer)
  }
  return Buffer.concat(chunks).toString()
}

const sendJson = (res: ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, { "content-type": "application/json" })
  res.end(JSON.stringify(body))
}

const apiError = (res: ServerResponse, status: number, message: string) =>
  sendJson(res, status, { type: "error", error: { type: status === 400 ? "invalid_request_error" : "api_error", message } })

const server = createServer(async(req, res) => {
  if (req.method !== "POST" || !req.url?.startsWith("/v1/messages")) {
    apiError(res, 404, "Only POST /v1/messages is supported"); return
  }

  let request: MessagesRequest
  try {
    request = JSON.parse(await readBody(req)) as MessagesRequest
  } catch {
    apiError(res, 400, "Invalid JSON body"); return
  }

  const started = Date.now()
  if (request.stream) {
    await streamClaude(request, res)
    console.log(`[claude-proxy] ${request.model} streamed ${Date.now() - started}ms`)
    return
  }
  try {
    const result = await runClaude(request)
    if (result.is_error) {
      apiError(res, 500, result.result ?? "claude failed"); return
    }
    const text = result.structured_output === undefined ? (result.result ?? "") : JSON.stringify(result.structured_output)
    const usage = result.usage ?? {}
    console.log(`[claude-proxy] ${request.model} ${Date.now() - started}ms`)
    sendJson(res, 200, {
      id: `msg_proxy_${randomUUID()}`,
      type: "message",
      role: "assistant",
      model: request.model,
      content: [{ type: "text", text }],
      stop_reason: "end_turn",
      stop_sequence: null,
      usage: {
        input_tokens: (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0),
        output_tokens: usage.output_tokens ?? 0,
      },
    }); return
  } catch (error) {
    console.error("[claude-proxy]", error)
    apiError(res, 500, error instanceof Error ? error.message : "claude failed"); return
  }
})

server.listen(PORT, () => console.log(`[claude-proxy] listening on http://localhost:${PORT}`))
