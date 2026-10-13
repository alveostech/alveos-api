import Fastify from "fastify"
import fastifySwagger from "@fastify/swagger"
import fastifyStatic from "@fastify/static"
import fastifyCookie from "@fastify/cookie"
import fastifySession from "@fastify/session"
import fastifyCors from "@fastify/cors"
import type { JsonSchemaToTsProvider } from "@fastify/type-provider-json-schema-to-ts"

// ROUTES
import registerDocsRoute from "$routes/docs"
import registerHealthRoute from "$routes/health"
import registerSchemaRoute from "$routes/schema"

// DOMAINS
import registerUsersDomain from "$domains/users/router"
import registerAuthDomain from "$domains/auth/router"
import registerInternalDomain from "$domains/internal/router"
import registerOrganizationsDomain from "$domains/organizations/router"
import registerDepartmentsDomain from "$domains/departments/router"
import registerKnowledgeDomain from "$domains/knowledge/router"

import env from "$env"
import service from "$utils/service"
import DrizzleSessionStore from "$utils/auth/sessionStore"
import { securityHook } from "$utils/auth/securityHook"
import S3, { bucketConfigs } from "$utils/S3"

const server = Fastify().withTypeProvider<JsonSchemaToTsProvider>()

server.register(fastifyStatic, {
  root: `${__dirname}/public`,
})

server.decorateRequest("user", null)

void (async() => {
  await server.register(fastifyCors, {
    origin: env.CORS_ORIGIN,
    credentials: true,
  })

  await server.register(fastifyCookie)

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
    if (req.session.userId !== undefined) {
      req.user = await service("users").get(req.session.userId)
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

  /* Domain routes and schemas */
  registerUsersDomain(server)
  registerAuthDomain(server)
  registerOrganizationsDomain(server)
  registerDepartmentsDomain(server)
  registerKnowledgeDomain(server)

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
})()
  .catch((error: unknown) => {
    console.error("Error starting server", error)
  })
