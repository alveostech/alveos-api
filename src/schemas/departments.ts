import { departmentsTable } from "$schemas/DepartmentsTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"

const departmentSelectSchema = selectSchema(departmentsTable)

export const departmentSchema = zodToJsonSchema(departmentSelectSchema)
