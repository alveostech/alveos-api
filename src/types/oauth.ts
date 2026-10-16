/**
 * Scopes an OAuth client (an MCP client) can be granted, as `<domain>:<read|write>`.
 * They cap what the client may do on the user's behalf: the user's own roles still apply on top.
 * Tools needing no scope (e.g. `whoami`) are available to every valid token.
 */
export enum OAUTH_SCOPE {
  USERS_READ = "users:read",
  USERS_WRITE = "users:write",
  ORGANIZATIONS_READ = "organizations:read",
  ORGANIZATIONS_WRITE = "organizations:write",
  DEPARTMENTS_READ = "departments:read",
  DEPARTMENTS_WRITE = "departments:write",
  KNOWLEDGE_READ = "knowledge:read",
  KNOWLEDGE_WRITE = "knowledge:write",
}

export const isOauthScope = (scope: string): scope is OAUTH_SCOPE => Object.values<string>(OAUTH_SCOPE).includes(scope)

/**
 * Carried by every authorization request and always granted, never a choice on the consent page (it
 * isn't an `OAUTH_SCOPE`). oidc-provider refuses an authorization that grants no scope at all: this
 * one is what lets a user tick nothing and still connect a client to the scope-free tools (`whoami`).
 */
export const MCP_BASE_SCOPE = "mcp"

/** The statically registered OAuth clients (no dynamic client registration). */
export enum OAUTH_CLIENT {
  CLAUDE = "claude",
  CLAUDE_CODE = "claude-code",
  KIRO = "kiro",
}
