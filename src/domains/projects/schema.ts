import { departmentsTable } from "$schemas/DepartmentsTable"
import { projectMembersTable } from "$schemas/ProjectMembersTable"
import { projectsTable } from "$schemas/ProjectsTable"
import { usersTable } from "$schemas/UsersTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"
import { z } from "zod"

const personSchema = selectSchema(usersTable).pick({ id: true, name: true, avatarColor: true })
const memberRoleSchema = selectSchema(projectMembersTable).shape.role

// a project with what its cards and pages show. `myRole` is null for someone who sees it without being in it
export const projectSummarySchema = zodToJsonSchema(
  "projectSummarySchema",
  selectSchema(projectsTable).omit({ leadDepartmentId: true, creatorId: true }).extend({
    leadDepartment: selectSchema(departmentsTable).pick({ id: true, name: true }),
    creator: personSchema.nullable(),
    members: z.array(personSchema.extend({ role: memberRoleSchema })),
    myRole: memberRoleSchema.nullable(),
  }),
)

// someone in a project, as its Members page shows them. `blocked` is the org-scoped one
export const projectMemberSchema = zodToJsonSchema(
  "projectMemberSchema",
  selectSchema(usersTable).pick({ id: true, name: true, email: true, avatarColor: true, accountCompleted: true }).extend({
    role: memberRoleSchema,
    joinedAt: selectSchema(projectMembersTable).shape.creationTimestamp,
    blocked: z.boolean(),
    departments: z.array(selectSchema(departmentsTable).pick({ id: true, name: true })),
  }),
)

export const schemas = [projectSummarySchema, projectMemberSchema]
