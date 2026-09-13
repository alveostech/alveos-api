import { organizationsTable } from "$schemas/OrganizationsTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"

const organizationSelectSchema = selectSchema(organizationsTable)

export const organizationSchema = zodToJsonSchema(organizationSelectSchema)
