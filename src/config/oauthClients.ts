import type { ClientMetadata } from "oidc-provider"
import { OAUTH_CLIENT } from "$types/oauth"

// Every client is public (no secret, PKCE enforced by the provider) and statically registered:
// dynamic client registration is off.
const publicClient = {
  token_endpoint_auth_method: "none",
  grant_types: ["authorization_code", "refresh_token"],
  response_types: ["code"],
} satisfies Partial<ClientMetadata>

/**
 * Native clients run a local callback listener. For `application_type: "native"`, oidc-provider
 * ignores the port of loopback redirect URIs (RFC 8252), so 9876 is only the port to configure on
 * the client side: another one still works, the path has to match.
 */
const LOOPBACK_PORT = 9876

export const oauthClients: ClientMetadata[] = [
  {
    // claude.ai and Claude Desktop custom connectors: the callback goes through Anthropic's servers
    client_id: OAUTH_CLIENT.CLAUDE,
    client_name: "Claude",
    application_type: "web",
    redirect_uris: [
      "https://claude.ai/api/mcp/auth_callback",
      "https://claude.com/api/mcp/auth_callback",
    ],
    ...publicClient,
  },
  {
    // `claude mcp add --transport http --client-id claude-code --callback-port 9876 <name> <url>`
    client_id: OAUTH_CLIENT.CLAUDE_CODE,
    client_name: "Claude Code",
    application_type: "native",
    redirect_uris: [`http://localhost:${LOOPBACK_PORT}/callback`],
    ...publicClient,
  },
  {
    // Kiro's mcp.json: `"oauth": { "clientId": "kiro", "redirectUri": "http://localhost:9876/oauth/callback" }`
    client_id: OAUTH_CLIENT.KIRO,
    client_name: "Kiro",
    application_type: "native",
    redirect_uris: [`http://localhost:${LOOPBACK_PORT}/oauth/callback`],
    ...publicClient,
  },
]
