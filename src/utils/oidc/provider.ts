import { createPrivateKey, createPublicKey } from "node:crypto"
import fastifyMiddie from "@fastify/middie"
import Provider, { errors, type Configuration } from "oidc-provider"
import env from "$env"
import { oauthClients } from "$config/oauthClients"
import { MCP_BASE_SCOPE, OAUTH_SCOPE } from "$types/oauth"
import { JsonSchemaFastifyInstance } from "$types"
import service from "$utils/service"
import DrizzleOidcAdapter, { findLatestGrantId } from "./DrizzleOidcAdapter"

export const OIDC_PREFIX = "/oidc"
export const OIDC_ISSUER = `${env.API_BASE_URL}${OIDC_PREFIX}`
// the only resource server the provider issues tokens for: the access tokens' audience
export const MCP_RESOURCE = `${env.API_BASE_URL}/mcp`

const SIGNING_KID = "sig-rs256-1"
// the base scope first: it's always granted, the others are the user's choice
export const ALL_SCOPES = [MCP_BASE_SCOPE, ...Object.values(OAUTH_SCOPE)]

/** Public key verifying the access tokens the provider signs (see `$mcp/server`). */
export const oidcPublicKey = createPublicKey(env.OIDC_PRIVATE_KEY)

const signingJwk = { ...createPrivateKey(env.OIDC_PRIVATE_KEY).export({ format: "jwk" }), use: "sig", alg: "RS256", kid: SIGNING_KID }

const usersService = service("users")

const configuration: Configuration = {
  adapter: DrizzleOidcAdapter,
  clients: oauthClients,
  jwks: { keys: [signingJwk] },
  scopes: ALL_SCOPES,
  cookies: {
    keys: env.OIDC_COOKIE_KEYS,
    // the interaction cookie must reach the API's /oauth/* interaction routes, called by the frontend
    short: { path: "/" },
  },
  pkce: { required: () => true },
  features: {
    devInteractions: { enabled: false },
    revocation: { enabled: true },
    resourceIndicators: {
      enabled: true,
      defaultResource: () => MCP_RESOURCE,
      useGrantedResource: () => true,
      getResourceServerInfo: (_ctx, resourceIndicator) => {
        if (resourceIndicator !== MCP_RESOURCE) {
          throw new errors.InvalidTarget()
        }
        return { scope: ALL_SCOPES.join(" "), accessTokenFormat: "jwt", accessTokenTTL: 60 * 60 }
      },
    },
  },
  ttl: {
    AuthorizationCode: 60,
    Interaction: 60 * 60,
    Session: 14 * 24 * 60 * 60,
    RefreshToken: 30 * 24 * 60 * 60,
    // outlives its refresh tokens; saving the grant again (a new consent) extends it
    Grant: 30 * 24 * 60 * 60,
  },
  interactions: {
    url: (_ctx, interaction) => `${env.APP_BASE_URL}/oauth/authorize?uid=${interaction.uid}`,
  },
  // only active, completed accounts can authorize a client or keep using its tokens
  findAccount: async(_ctx, accountId) => {
    const user = await usersService.get(Number(accountId))
    if (!user || user.blocked || !user.accountCompleted) {
      return undefined
    }
    return {
      accountId,
      claims: () => ({ sub: accountId, email: user.email, name: user.name }),
    }
  },
  // MCP clients don't ask for `offline_access`: every client allowed to refresh gets a refresh token
  issueRefreshToken: (_ctx, client) => client.grantTypeAllowed("refresh_token"),
  // A user consents once per client: the grant is reused even after the OIDC session that created it
  // is gone, until it expires or is revoked.
  loadExistingGrant: async ctx => {
    const clientId = ctx.oidc.client?.clientId
    const accountId = ctx.oidc.session?.accountId
    if (!clientId || !accountId) {
      return undefined
    }

    const grantId = ctx.oidc.result?.consent?.grantId
      ?? ctx.oidc.session?.grantIdFor(clientId)
      ?? await findLatestGrantId(Number(accountId), clientId)

    return grantId ? ctx.oidc.provider.Grant.find(grantId) : undefined
  },
}

export const oidcProvider = new Provider(OIDC_ISSUER, configuration)

// behind the load balancer: trust X-Forwarded-Proto, or the provider would build http:// URLs
oidcProvider.proxy = env.ENVIRONMENT === "production"

// MCP clients may omit `scope`: ask for every scope, the user picks which ones to grant on the consent page.
// A client asking for specific scopes gets the base scope added, so the authorization never grants nothing.
oidcProvider.use(async(ctx, next) => {
  // The provider builds its URLs (e.g. the interaction's resume URL) with a mount path taken from
  // `req.originalUrl` minus `ctx.url`. Rewriting the query below rewrites `ctx.url` too, so the two
  // stop matching and `/oidc` is lost: `ctx.mountPath` is its fallback, set it explicitly.
  ctx.mountPath = OIDC_PREFIX

  const { scope } = ctx.query
  if (ctx.path === "/auth" && !scope) {
    ctx.query = { ...ctx.query, scope: ALL_SCOPES.join(" ") }
  } else if (ctx.path === "/auth" && typeof scope === "string" && !scope.split(" ").includes(MCP_BASE_SCOPE)) {
    ctx.query = { ...ctx.query, scope: `${MCP_BASE_SCOPE} ${scope}` }
  }
  await next()
})

/**
 * Mounts the provider (a Koa app) under `/oidc`. It must be registered before the other plugins'
 * hooks: the provider answers its own requests, CORS and cookies included.
 */
export const registerOidcProvider = async(server: JsonSchemaFastifyInstance) => {
  await server.register(fastifyMiddie)
  server.use(OIDC_PREFIX, oidcProvider.callback())
}
