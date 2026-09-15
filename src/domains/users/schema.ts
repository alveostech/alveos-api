import { usersTable } from "$schemas/UsersTable"
import { organizationUsersTable } from "$schemas/OrganizationUsersTable"
import { organizationsTable } from "$schemas/OrganizationsTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"
import { z } from "zod"

const userSelectSchema = selectSchema(usersTable)
const organizationUserSelectSchema = selectSchema(organizationUsersTable)
const organizationSelectSchema = selectSchema(organizationsTable)

export const userSchema = zodToJsonSchema("userSchema", userSelectSchema)

// public-facing user representation: never leak the password hash
export const userPublicSchema = zodToJsonSchema(
  "userPublicSchema",
  userSelectSchema.omit({ passwordHash: true }),
)

// example: fewer columns exposed (e.g. for a route that shouldn't leak everything)
export const userRestrictedSchema = zodToJsonSchema(
  "userRestrictedSchema",
  userSelectSchema.pick({ id: true, name: true }),
)

// example: extra, non-table fields added on top
export const userExtendedSchema = zodToJsonSchema(
  "userExtendedSchema",
  userSelectSchema.extend({ displayName: z.string() }),
)

// dev/internal utility-login view: user + their organization memberships
export const userWithOrganizationsSchema = zodToJsonSchema(
  "userWithOrganizationsSchema",
  userSelectSchema.omit({ passwordHash: true }).extend({
    organizationUsers: z.array(
      organizationUserSelectSchema.omit({ userId: true }).extend({
        organization: organizationSelectSchema,
      }),
    ),
  }),
)

export const schemas = [
  userSchema,
  userPublicSchema,
  userRestrictedSchema,
  userExtendedSchema,
  userWithOrganizationsSchema,
]
