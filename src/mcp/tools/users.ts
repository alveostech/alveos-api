import type { McpServer } from "@modelcontextprotocol/server"
import { getUserWithOrganizations } from "$domains/users/userWithOrganizations"
import type { McpContext } from "../context"
import { jsonResult, registerScopedTool } from "./registerScopedTool"

export const registerUsersTools = (mcpServer: McpServer, ctx: McpContext) => {
  registerScopedTool(mcpServer, ctx, {
    name: "whoami",
    title: "Who am I",
    description: "Get the authenticated user: their profile, the organizations they belong to (with their role) and, "
      + "for each organization, their departments. Use it to know whose behalf you act on and which spaces they can reach.",
    // only the caller's own data: every token gets it
    scope: null,
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async() => {
    const { passwordHash: _passwordHash, ...user } = await getUserWithOrganizations(ctx.user.id)
    return jsonResult({ ...user, grantedScopes: [...ctx.scopes] })
  })
}
