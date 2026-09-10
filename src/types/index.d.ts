
import type { JsonSchemaToTsProvider } from "@fastify/type-provider-json-schema-to-ts"
import type {
  RawServerDefault,
  RawRequestDefaultExpression,
  RawReplyDefaultExpression,
  FastifyBaseLogger,
  FastifyInstance,
} from "fastify"
import type { UserSchema } from "$schemas/UsersTable"

export type JsonSchemaFastifyInstance = FastifyInstance<
  RawServerDefault,
  RawRequestDefaultExpression,
  RawReplyDefaultExpression,
  FastifyBaseLogger,
  JsonSchemaToTsProvider
>

declare module "fastify" {
  interface Session {
    userId?: number
  }

  interface FastifyRequest {
    user: UserSchema | null
  }
}
