import type { FastifyReply, FastifyRequest } from "fastify"
import { McpServer } from "@modelcontextprotocol/server"
import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node"
import { jwtVerify } from "jose"
import env from "$env"
import { JsonSchemaFastifyInstance } from "$types"
import { isOauthScope } from "$types/oauth"
import service from "$utils/service"
import { MCP_RESOURCE, OIDC_ISSUER, oidcPublicKey } from "$utils/oidc/provider"
import type { McpContext } from "./context"
import { registerTools } from "./tools"

export const MCP_RESOURCE_METADATA_URL = `${env.API_BASE_URL}/.well-known/oauth-protected-resource/mcp`

const usersService = service("users")

/** The token's user and scopes, or `null` when the token is missing, invalid, expired, or its user can't sign in anymore. */
const authenticate = async(req: FastifyRequest): Promise<McpContext | null> => {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]
  if (!token) {
    return null
  }

  try {
    const { payload } = await jwtVerify<{ scope?: string, client_id?: string }>(token, oidcPublicKey, {
      issuer: OIDC_ISSUER,
      audience: MCP_RESOURCE,
      algorithms: ["RS256"],
      typ: "at+jwt",
    })

    // tokens outlive a block: check the account on every request, as the session preHandler does
    const user = payload.sub ? await usersService.get(Number(payload.sub)) : undefined
    if (!user || user.blocked || !user.accountCompleted) {
      return null
    }

    return {
      user,
      scopes: new Set(payload.scope?.split(" ").filter(isOauthScope) ?? []),
      clientId: payload.client_id ?? "unknown",
    }
  } catch {
    return null
  }
}

// MCP clients discover the authorization server from this header (RFC 9728)
const unauthorized = (reply: FastifyReply) => reply
  .status(401)
  .header("WWW-Authenticate", `Bearer realm="Alveos MCP", resource_metadata="${MCP_RESOURCE_METADATA_URL}"`)
  .send({ message: "Unauthorized" })

const createMcpServer = (ctx: McpContext) => {
  const mcpServer = new McpServer({
    name: "alveos-mcp-server",
    title: "Alveos",
    version: "1.0.0",
  }, {
    capabilities: { tools: { listChanged: false } },
  })
  registerTools(mcpServer, ctx)
  return mcpServer
}

/**
 * The MCP endpoint, stateless: every POST gets its own server and transport, built for the token's
 * user and scopes. Outside the SDK on purpose (hidden from the OpenAPI schema) and outside
 * `config.security`: it authenticates with a Bearer access token, not the app session.
 */
export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/mcp",
    schema: { hide: true },
    handler: async(req, reply) => {
      const ctx = await authenticate(req)
      if (!ctx) {
        return unauthorized(reply)
      }

      const mcpServer = createMcpServer(ctx)
      const transport = new NodeStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })

      // the transport writes the response itself
      reply.hijack()
      reply.raw.on("close", () => {
        void Promise.allSettled([transport.close(), mcpServer.close()])
      })

      try {
        await mcpServer.connect(transport)
        await transport.handleRequest(req.raw, reply.raw, req.body)
      } catch (error) {
        console.error("MCP request failed", error)
        if (!reply.raw.headersSent) {
          reply.raw.writeHead(500, { "Content-Type": "application/json" })
          reply.raw.end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32_603, message: "Internal server error" }, id: null }))
        }
      }
    },
  })

  // stateless server: no SSE stream to open (GET) and no session to end (DELETE)
  server.route({
    method: ["GET", "DELETE"],
    url: "/mcp",
    schema: { hide: true },
    handler: async(_req, reply) => reply
      .status(405)
      .header("Allow", "POST")
      .send({ jsonrpc: "2.0", error: { code: -32_000, message: "Method not allowed" }, id: null }),
  })
}
