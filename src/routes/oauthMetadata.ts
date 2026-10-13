import { JsonSchemaFastifyInstance } from "$types"
import { OAUTH_SCOPE } from "$types/oauth"
import { MCP_RESOURCE, OIDC_ISSUER, OIDC_PREFIX } from "$utils/oidc/provider"

/**
 * Discovery for MCP clients: the MCP endpoint's protected resource metadata (RFC 9728), pointing to
 * the OIDC provider as its authorization server.
 */
export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "GET",
    url: "/.well-known/oauth-protected-resource/mcp",
    schema: { hide: true },
    handler: async(_req, reply) => reply.send({
      resource: MCP_RESOURCE,
      authorization_servers: [OIDC_ISSUER],
      scopes_supported: Object.values(OAUTH_SCOPE),
      bearer_methods_supported: ["header"],
      resource_name: "Alveos",
    }),
  })

  // The provider only serves `/oidc/.well-known/openid-configuration`: some MCP clients look for the
  // RFC 8414 location instead, so the same document is served there too.
  server.route({
    method: "GET",
    url: `/.well-known/oauth-authorization-server${OIDC_PREFIX}`,
    schema: { hide: true },
    handler: async(req, reply) => {
      // The provider builds the endpoints' URLs from the request's Host (and X-Forwarded-* behind the
      // load balancer): without the caller's headers, `inject` would make them http://localhost/...
      const discovery = await server.inject({
        method: "GET",
        url: `${OIDC_PREFIX}/.well-known/openid-configuration`,
        headers: req.headers,
      })
      return reply
        .status(discovery.statusCode)
        .header("Content-Type", "application/json")
        .send(discovery.body)
    },
  })
}
