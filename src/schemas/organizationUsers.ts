import { organizationUsersTable } from "$schemas/OrganizationUsersTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"

const organizationUserSelectSchema = selectSchema(organizationUsersTable)

export const organizationUserSchema = zodToJsonSchema(organizationUserSelectSchema)
