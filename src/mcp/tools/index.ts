import type { McpServer } from "@modelcontextprotocol/server"
import type { McpContext } from "../context"
import { registerUsersTools } from "./users"

// One file per domain, each registering its tools through `registerScopedTool`
export const registerTools = (mcpServer: McpServer, ctx: McpContext) => {
  registerUsersTools(mcpServer, ctx)
}
