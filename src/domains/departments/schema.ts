import { departmentsTable } from "$schemas/DepartmentsTable"
import { usersTable } from "$schemas/UsersTable"
import { departmentUsersTable } from "$schemas/DepartmentUsersTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"

const departmentSelectSchema = selectSchema(departmentsTable)
const userSelectSchema = selectSchema(usersTable)
const departmentUserSelectSchema = selectSchema(departmentUsersTable)

export const departmentSchema = zodToJsonSchema("departmentSchema", departmentSelectSchema)

// a member of a department: public user fields + their membership role, membership itself hidden
export const departmentUserPublicSchema = zodToJsonSchema(
  "departmentUserPublicSchema",
  userSelectSchema.omit({ passwordHash: true }).extend({
    role: departmentUserSelectSchema.shape.role,
  }),
)

export const schemas = [departmentSchema, departmentUserPublicSchema]
