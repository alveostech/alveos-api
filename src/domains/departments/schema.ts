import { departmentsTable } from "$schemas/DepartmentsTable"
import { usersTable } from "$schemas/UsersTable"
import { departmentUsersTable } from "$schemas/DepartmentUsersTable"
import { organizationUsersTable } from "$schemas/OrganizationUsersTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"
import { z } from "zod"

const departmentSelectSchema = selectSchema(departmentsTable)
const userSelectSchema = selectSchema(usersTable)
const departmentUserSelectSchema = selectSchema(departmentUsersTable)
const organizationUserSelectSchema = selectSchema(organizationUsersTable)

export const departmentSchema = zodToJsonSchema("departmentSchema", departmentSelectSchema)

// a department as listed on the organization page: its fields + how many members it has and who its admins are
// (members blocked in the organization are left out of both, since they have no access)
export const departmentSummarySchema = zodToJsonSchema(
  "departmentSummarySchema",
  departmentSelectSchema.extend({
    memberCount: z.number(),
    admins: z.array(userSelectSchema.pick({ id: true, name: true })),
    // "open" is not Done: open or waiting
    issueCounts: z.object({ open: z.number(), total: z.number() }),
  }),
)

// a member of a department: public user fields + their department role, membership itself hidden.
// `blocked` is the org-scoped one (OrganizationUsers.blocked), as in organizationUserPublicSchema
export const departmentUserPublicSchema = zodToJsonSchema(
  "departmentUserPublicSchema",
  userSelectSchema.omit({ passwordHash: true, blocked: true }).extend({
    role: departmentUserSelectSchema.shape.role,
    blocked: organizationUserSelectSchema.shape.blocked,
    // the department's issues assigned to them that aren't Done
    openIssueCount: z.number(),
  }),
)

export const schemas = [departmentSchema, departmentSummarySchema, departmentUserPublicSchema]
