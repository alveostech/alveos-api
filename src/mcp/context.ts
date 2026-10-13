import type { UserSchema } from "$schemas/UsersTable"
import type { OAUTH_SCOPE } from "$types/oauth"

/** Who is calling and what the token allows, built once per MCP request from the access token. */
export type McpContext = {
  user: UserSchema
  scopes: Set<OAUTH_SCOPE>
  clientId: string
}
