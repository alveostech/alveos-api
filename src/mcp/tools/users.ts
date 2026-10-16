import type { McpServer } from "@modelcontextprotocol/server"
import { z } from "zod"
import { OAUTH_SCOPE } from "$types/oauth"
import { AVATAR_COLOR } from "$types/users"
import { getUserWithOrganizations } from "$domains/users/userWithOrganizations"
import { getMyStats } from "$domains/users/getMyStats"
import { updateMyProfile } from "$domains/users/updateMyProfile"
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

  registerScopedTool(mcpServer, ctx, {
    name: "get_my_stats",
    title: "Get my stats",
    description: "Get the authenticated user's personal stats across every organization they belong to: organizations, "
      + "departments, knowledge items they created, active sessions, and when they joined.",
    // only the caller's own data: every token gets it
    scope: null,
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async() => jsonResult(await getMyStats(ctx.user)))

  registerScopedTool(mcpServer, ctx, {
    name: "update_my_profile",
    title: "Update my profile",
    description: "Update the authenticated user's own profile: their name and, optionally, their avatar color.",
    scope: OAUTH_SCOPE.USERS_WRITE,
    inputSchema: z.strictObject({
      name: z.string().trim().min(1).max(255).describe("Their display name"),
      avatarColor: z.enum(AVATAR_COLOR).optional().describe("Omit to keep the current one"),
    }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async({ name, avatarColor }) => jsonResult(await updateMyProfile(ctx.user.id, { name, avatarColor })))
}
