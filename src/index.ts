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
import registerUsersRouter from "$routes/users/usersRouter"
import registerAuthRouter from "$routes/auth/authRouter"
import registerInternalRouter from "$routes/internal/internalRouter"

import env from "$env"
import service from "$utils/service"
import DrizzleSessionStore from "$utils/auth/sessionStore"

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

  await server.register(fastifySwagger, {
    openapi: {
      openapi: "3.1.0",
      info: {
        title: "Fastify typed API",
        version: "1.0.0",
      },
    },

  })

  registerDocsRoute(server)
  registerHealthRoute(server)
  registerSchemaRoute(server)
  registerUsersRouter(server)
  registerAuthRouter(server)

  if (env.ENVIRONMENT === "local") {
    registerInternalRouter(server)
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
