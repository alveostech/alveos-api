import { usersTable } from "$schemas/UsersTable"
import { organizationUsersTable } from "$schemas/OrganizationUsersTable"
import { organizationsTable } from "$schemas/OrganizationsTable"
import { departmentUsersTable } from "$schemas/DepartmentUsersTable"
import { departmentsTable } from "$schemas/DepartmentsTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"
import { z } from "zod"

const userSelectSchema = selectSchema(usersTable)
const organizationUserSelectSchema = selectSchema(organizationUsersTable)
const organizationSelectSchema = selectSchema(organizationsTable)
const departmentUserSelectSchema = selectSchema(departmentUsersTable)
const departmentSelectSchema = selectSchema(departmentsTable)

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

// a department membership, as seen from the current user's own session:
// role + which department, without re-exposing the organizationUserId link
const sessionDepartmentMembershipSchema = departmentUserSelectSchema
  .omit({ organizationUserId: true })
  .extend({ department: departmentSelectSchema })

// dev/internal utility-login view: user + their organization (and, per
// organization, department) memberships
export const userWithOrganizationsSchema = zodToJsonSchema(
  "userWithOrganizationsSchema",
  userSelectSchema.omit({ passwordHash: true }).extend({
    organizationUsers: z.array(
      organizationUserSelectSchema.omit({ userId: true }).extend({
        organization: organizationSelectSchema,
        departmentUsers: z.array(sessionDepartmentMembershipSchema),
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
