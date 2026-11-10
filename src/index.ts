import Fastify from "fastify"
import fastifySwagger from "@fastify/swagger"
import fastifyStatic from "@fastify/static"
import fastifyCookie from "@fastify/cookie"
import fastifySession from "@fastify/session"
import fastifyCors from "@fastify/cors"
import fastifyRateLimit from "@fastify/rate-limit"
import { fastifyRequestContext } from "@fastify/request-context"
import type { JsonSchemaToTsProvider } from "@fastify/type-provider-json-schema-to-ts"

// ROUTES
import registerDocsRoute from "$routes/docs"
import registerHealthRoute from "$routes/health"
import registerSchemaRoute from "$routes/schema"
import registerOauthMetadataRoutes from "$routes/oauthMetadata"

// MCP
import registerMcpServer from "$mcp/server"

// DOMAINS
import registerUsersDomain from "$domains/users/router"
import registerAuthDomain from "$domains/auth/router"
import registerInternalDomain from "$domains/internal/router"
import registerOrganizationsDomain from "$domains/organizations/router"
import registerDepartmentsDomain from "$domains/departments/router"
import registerIssueStatusesDomain from "$domains/issueStatuses/router"
import registerIssueTypesDomain from "$domains/issueTypes/router"
import registerCustomFieldsDomain from "$domains/customFields/router"
import registerIssueViewsDomain from "$domains/issueViews/router"
import registerIssuesDomain from "$domains/issues/router"
import registerProjectsDomain from "$domains/projects/router"
import registerKnowledgeDomain from "$domains/knowledge/router"
import registerOauthDomain from "$domains/oauth/router"
import registerAssistantDomain from "$domains/assistant/router"
import registerStaffDomain from "$domains/staff/router"
import registerCreationDraftsDomain from "$domains/creationDrafts/router"

import env from "$env"
import service from "$utils/service"
import DrizzleSessionStore from "$utils/auth/sessionStore"
import { securityHook } from "$utils/auth/securityHook"
import { AUTH_MARKER_COOKIE, clearAuthMarkerCookie, setAuthMarkerCookie } from "$utils/auth/authMarkerCookie"
import { startExpiredSessionsCleanup } from "$utils/auth/sessionCleanup"
import { startKnowledgeIndexing } from "$utils/knowledgeIndex/worker"
import { startIssueIndexing } from "$utils/issueIndex/worker"
import { registerOidcProvider } from "$utils/oidc/provider"
import { startScheduledJobs } from "./jobs"
import { DEFAULT_LOCALE, parseAcceptLanguage, toUserLocale } from "$utils/i18n"
import S3, { bucketConfigs } from "$utils/S3"

const server = Fastify().withTypeProvider<JsonSchemaToTsProvider>()

// How often a signed-in user's lastActiveAt is written: the staff dashboard counts active users by the day
const ACTIVITY_WRITE_INTERVAL_MS = 60 * 60 * 1000

server.register(fastifyStatic, {
  root: `${__dirname}/public`,
})

server.decorateRequest("user", null)

void (async() => {
  // first: the OIDC provider answers its own requests, before the hooks below (CORS, session) run
  await registerOidcProvider(server)

  await server.register(fastifyCors, {
    origin: env.CORS_ORIGIN,
    credentials: true,
  })

  await server.register(fastifyCookie)

  // per-request locale for `t()` (emails): the frontend sends the language in use as Accept-Language
  await server.register(fastifyRequestContext, { defaultStoreValues: { locale: DEFAULT_LOCALE } })
  server.addHook("onRequest", async req => {
    req.requestContext.set("locale", parseAcceptLanguage(req.headers["accept-language"]))
  })

  // only routes that opt in with `config.rateLimit` are limited (see `authRateLimit`)
  await server.register(fastifyRateLimit, { global: false })

  await server.register(fastifySession, {
    secret: env.SESSION_SECRET,
    store: new DrizzleSessionStore(),
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: env.ENVIRONMENT === "production",
      maxAge: env.SESSION_MAX_AGE_DAYS * 24 * 60 * 60 * 1000,
    },
    saveUninitialized: false,
  })

  server.addHook("preHandler", async req => {
    if (req.session.userId === undefined) {
      return
    }
    const user = await service("users").get(req.session.userId)
    // a deleted or blocked account loses its sessions right away, not only at its next login
    if (!user || user.blocked) {
      await req.session.destroy()
      return
    }
    // remembered for emails sent outside their requests; only when the request names a language
    const locale = req.headers["accept-language"] && toUserLocale(parseAcceptLanguage(req.headers["accept-language"]))
    if (locale && locale !== user.locale) {
      await service("users").update(user.id, { locale })
      user.locale = locale
    }
    // what "active" means on the staff dashboard: written at most once an hour, not on every request
    const now = new Date()
    if (!user.lastActiveAt || now.getTime() - user.lastActiveAt.getTime() >= ACTIVITY_WRITE_INTERVAL_MS) {
      await service("users").update(user.id, { lastActiveAt: now })
      user.lastActiveAt = now
    }
    req.user = user
  })

  // The marker cookie follows the session: renewed with it on every signed-in response (the
  // session cookie rolls), cleared as soon as there's no session left (expired, ended, logged out).
  server.addHook("onSend", async(req, reply) => {
    // Both can be missing: `session.destroy()` sets the session to null, and a CORS preflight is
    // answered by @fastify/cors before the cookie and session plugins ever run.
    const session = req.session as typeof req.session | null | undefined
    const cookies = req.cookies as typeof req.cookies | undefined
    if (session?.userId !== undefined) {
      setAuthMarkerCookie(reply)
    } else if (cookies?.[AUTH_MARKER_COOKIE]) {
      clearAuthMarkerCookie(reply)
    }
  })

  server.addHook("preHandler", securityHook)

  await server.register(fastifySwagger, {
    openapi: {
      openapi: "3.1.0",
      info: {
        title: "Fastify typed API",
        version: "1.0.0",
      },
    },
    refResolver: {
      buildLocalReference: (json, _baseUri, _fragment, i) => (json.$id as string | undefined) ?? `def-${i}`,
    },
  })

  /* Utility routes */
  registerDocsRoute(server)
  registerHealthRoute(server)
  registerSchemaRoute(server)
  registerOauthMetadataRoutes(server)

  /* MCP server (Bearer access tokens from the OIDC provider) */
  registerMcpServer(server)

  /* Domain routes and schemas */
  registerUsersDomain(server)
  registerAuthDomain(server)
  registerOrganizationsDomain(server)
  registerDepartmentsDomain(server)
  registerIssueStatusesDomain(server)
  registerIssueTypesDomain(server)
  registerCustomFieldsDomain(server)
  registerIssueViewsDomain(server)
  registerIssuesDomain(server)
  registerProjectsDomain(server)
  registerKnowledgeDomain(server)
  registerOauthDomain(server)
  registerAssistantDomain(server)
  registerStaffDomain(server)
  registerCreationDraftsDomain(server)

  if (env.ENVIRONMENT === "local") {
    registerInternalDomain(server)
  }

  // Local MinIO starts empty: create every configured bucket (no-op if it already exists)
  if (env.S3_ENDPOINT) {
    for (const slug of Object.keys(bucketConfigs) as (keyof typeof bucketConfigs)[]) {
      await S3(slug).tryBucketCreation()
    }
  }

  await server.ready()
  await server.listen({
    port: env.PORT,
    host: "0.0.0.0",
  })

  console.log(`Server listening on http://localhost:${env.PORT}`)

  startExpiredSessionsCleanup()
  startKnowledgeIndexing()
  startIssueIndexing()
  await startScheduledJobs()
})()
  .catch((error: unknown) => {
    console.error("Error starting server", error)
  })
