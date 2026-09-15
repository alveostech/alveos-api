import { organizationsTable } from "$schemas/OrganizationsTable"
import { usersTable } from "$schemas/UsersTable"
import { organizationUsersTable } from "$schemas/OrganizationUsersTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"

const organizationSelectSchema = selectSchema(organizationsTable)
const userSelectSchema = selectSchema(usersTable)
const organizationUserSelectSchema = selectSchema(organizationUsersTable)

export const organizationSchema = zodToJsonSchema("organizationSchema", organizationSelectSchema)

// a member of an organization: public user fields + their membership role, membership itself hidden
export const organizationUserPublicSchema = zodToJsonSchema(
  "organizationUserPublicSchema",
  userSelectSchema.omit({ passwordHash: true }).extend({
    role: organizationUserSelectSchema.shape.role,
  }),
)

export const schemas = [organizationSchema, organizationUserPublicSchema]
