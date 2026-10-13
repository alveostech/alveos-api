import type { CallToolResult, McpServer, StandardSchemaWithJSON, ToolAnnotations, ToolCallback } from "@modelcontextprotocol/server"
import type { OAUTH_SCOPE } from "$types/oauth"
import type { McpContext } from "../context"

type ScopedTool<Input extends StandardSchemaWithJSON | undefined> = {
  name: string
  title: string
  description: string
  /** The scope the token must hold for the tool to exist at all; `null` for tools every token gets. */
  scope: OAUTH_SCOPE | null
  inputSchema?: Input
  annotations?: ToolAnnotations
}

/**
 * Registers a tool only if the token holds its scope: a client never even sees the tools it wasn't
 * granted. The scope is a ceiling, not a permission: the handler still checks the user's own roles.
 */
export const registerScopedTool = <Input extends StandardSchemaWithJSON | undefined = undefined>(
  mcpServer: McpServer,
  ctx: McpContext,
  { scope, name, ...config }: ScopedTool<Input>,
  handler: ToolCallback<Input>,
) => {
  if (scope && !ctx.scopes.has(scope)) {
    return
  }
  mcpServer.registerTool(name, config, handler)
}

/** A tool result carrying `data` as JSON, both as text (for every client) and structured. */
export const jsonResult = (data: object): CallToolResult => ({
  content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
  structuredContent: data as Record<string, unknown>,
})
