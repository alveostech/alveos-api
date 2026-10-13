/**
 * Scopes an OAuth client (an MCP client) can be granted, as `<domain>:<read|write>`.
 * They cap what the client may do on the user's behalf: the user's own roles still apply on top.
 * Tools needing no scope (e.g. `whoami`) are available to every valid token.
 */
export enum OAUTH_SCOPE {
  USERS_READ = "users:read",
  ORGANIZATIONS_READ = "organizations:read",
  DEPARTMENTS_READ = "departments:read",
  KNOWLEDGE_READ = "knowledge:read",
  KNOWLEDGE_WRITE = "knowledge:write",
}

export const isOauthScope = (scope: string): scope is OAUTH_SCOPE => Object.values<string>(OAUTH_SCOPE).includes(scope)

/** The statically registered OAuth clients (no dynamic client registration). */
export enum OAUTH_CLIENT {
  CLAUDE = "claude",
  CLAUDE_CODE = "claude-code",
  KIRO = "kiro",
}
