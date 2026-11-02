import type { McpServer } from "@modelcontextprotocol/server"
import type { McpContext } from "../context"
import { registerUsersTools } from "./users"
import { registerOrganizationsTools } from "./organizations"
import { registerDepartmentsTools } from "./departments"
import { registerKnowledgeTools } from "./knowledge"

// One file per domain, each registering its tools through `registerScopedTool`/`registerSecuredTool`
export const registerTools = (mcpServer: McpServer, ctx: McpContext) => {
  registerUsersTools(mcpServer, ctx)
  registerOrganizationsTools(mcpServer, ctx)
  registerDepartmentsTools(mcpServer, ctx)
  registerKnowledgeTools(mcpServer, ctx)
}
