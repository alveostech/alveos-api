
import type { JsonSchemaToTsProvider } from "@fastify/type-provider-json-schema-to-ts"
import type {
  RawServerDefault,
  RawRequestDefaultExpression,
  RawReplyDefaultExpression,
  FastifyBaseLogger,
  FastifyInstance,
} from "fastify"
import type { UserSchema } from "$schemas/UsersTable"
import type { USER_ROLE } from "$types/roles"

export type JsonSchemaFastifyInstance = FastifyInstance<
  RawServerDefault,
  RawRequestDefaultExpression,
  RawReplyDefaultExpression,
  FastifyBaseLogger,
  JsonSchemaToTsProvider
>

/**
 * Recursive route-level authorization requirement, read by `securityHook`. Absent = public route
 * (still built via `Sec.req`/`Sec.and`/`Sec.or`/`requireRole`/`requireAuth`, see `securityHook.ts`).
 * `ORGANIZATION_ADMIN`/`DEPARTMENT_ADMIN` leaves require the route's body to carry a `handler`
 * object with `targetOrganizationId`/`targetDepartmentId`.
 */
export type SecurityLeaf = {
  type: "req"
  role: USER_ROLE
}

export type SecurityAnd = {
  type: "and"
  conditions: SecurityNode[]
}

export type SecurityOr = {
  type: "or"
  conditions: SecurityNode[]
}

export type SecurityNode = SecurityLeaf | SecurityAnd | SecurityOr

declare module "fastify" {
  interface Session {
    userId?: number
  }

  interface FastifyRequest {
    user: UserSchema | null
  }

  interface FastifyContextConfig {
    /**
     * A `SecurityNode` tree, `true` to require authentication only (any role), or `"guest"` for
     * signed-out callers only (login, invite and reset links). Absent = public.
     */
    security?: SecurityNode | true | "guest"
  }
}
