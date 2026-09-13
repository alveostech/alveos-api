import { departmentUsersTable } from "$schemas/DepartmentUsersTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"

const departmentUserSelectSchema = selectSchema(departmentUsersTable)

export const departmentUserSchema = zodToJsonSchema(departmentUserSelectSchema)
