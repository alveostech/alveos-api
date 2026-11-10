import { organizationsTable } from "$schemas/OrganizationsTable"
import { usersTable } from "$schemas/UsersTable"
import { organizationUsersTable } from "$schemas/OrganizationUsersTable"
import { departmentsTable } from "$schemas/DepartmentsTable"
import { departmentUsersTable } from "$schemas/DepartmentUsersTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"
import { z } from "zod"

// why and by whom it was blocked are for the staff only: members just see that it is (blockedAt)
const organizationSelectSchema = selectSchema(organizationsTable).omit({ blockedReason: true, blockedById: true })
const userSelectSchema = selectSchema(usersTable)
const organizationUserSelectSchema = selectSchema(organizationUsersTable)
const departmentSelectSchema = selectSchema(departmentsTable)
const departmentUserSelectSchema = selectSchema(departmentUsersTable)

export const organizationSchema = zodToJsonSchema("organizationSchema", organizationSelectSchema)

// a member of an organization: public user fields + their membership role/block, membership itself hidden.
// `blocked` is the org-scoped one (OrganizationUsers.blocked), the account-wide Users.blocked is omitted
// so the two can't be confused
export const organizationUserPublicSchema = zodToJsonSchema(
  "organizationUserPublicSchema",
  userSelectSchema.omit({ passwordHash: true, blocked: true }).extend({
    role: organizationUserSelectSchema.shape.role,
    blocked: organizationUserSelectSchema.shape.blocked,
    departments: z.array(
      departmentSelectSchema.pick({ id: true, name: true }).extend({
        role: departmentUserSelectSchema.shape.role,
      }),
    ),
    // issues assigned to them in the organization that aren't Done
    openIssueCount: z.number(),
    // the organization's issues shared with them, per department they come from
    sharedIssues: z.array(z.object({ department: departmentSelectSchema.pick({ id: true, name: true }), count: z.number() })),
  }),
)

export const schemas = [organizationSchema, organizationUserPublicSchema]
