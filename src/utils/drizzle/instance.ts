import * as schema from "$schemas"
import relations from "$schemas/relations"
import env from "$env"
import { drizzle as Drizzle } from "drizzle-orm/postgres-js"
import Postgres from "postgres"
import { CustomLogger } from "./log"

export const postgresInstance = Postgres({
  host: env.POSTGRES_HOST,
  port: env.POSTGRES_PORT,
  user: env.POSTGRES_USER,
  password: env.POSTGRES_PASSWORD,
  database: env.POSTGRES_DB,
})

export type DrizzleSchemas = typeof schema
export type DrizzleRelations = typeof relations
export { relations, schema }

/** Singleton db handle. Use {@link db} (or services) to pick up the active tx. */
export const drizzle = Drizzle({
  client: postgresInstance,
  relations,
  logger: new CustomLogger(),
})
