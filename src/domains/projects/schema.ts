import { departmentsTable } from "$schemas/DepartmentsTable"
import { issuesTable } from "$schemas/IssuesTable"
import { issueStatusesTable } from "$schemas/IssueStatusesTable"
import { projectMembersTable } from "$schemas/ProjectMembersTable"
import { projectsTable } from "$schemas/ProjectsTable"
import { usersTable } from "$schemas/UsersTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"
import { z } from "zod"

const personSchema = selectSchema(usersTable).pick({ id: true, name: true, avatarColor: true })
const memberRoleSchema = selectSchema(projectMembersTable).shape.role
const departmentRefSchema = selectSchema(departmentsTable).pick({ id: true, name: true })
const kindCountsSchema = z.object({ OPEN: z.number(), WAITING: z.number(), DONE: z.number() })

// a project with what its cards and pages show. `myRole` is null for someone who sees it without being in it
export const projectSummarySchema = zodToJsonSchema(
  "projectSummarySchema",
  selectSchema(projectsTable).omit({ leadDepartmentId: true, creatorId: true }).extend({
    leadDepartment: selectSchema(departmentsTable).pick({ id: true, name: true }),
    creator: personSchema.nullable(),
    members: z.array(personSchema.extend({ role: memberRoleSchema })),
    myRole: memberRoleSchema.nullable(),
    // the departments its issues come from, lead first
    departments: z.array(departmentRefSchema),
    issueCounts: kindCountsSchema,
    // AT_RISK has late work, ON_TRACK moved lately, QUIET didn't, EMPTY has no issues
    health: z.enum(["AT_RISK", "ON_TRACK", "QUIET", "EMPTY"]),
  }),
)

// someone in a project, as its Members page shows them. `blocked` is the org-scoped one
export const projectMemberSchema = zodToJsonSchema(
  "projectMemberSchema",
  selectSchema(usersTable).pick({ id: true, name: true, email: true, avatarColor: true, accountCompleted: true }).extend({
    role: memberRoleSchema,
    joinedAt: selectSchema(projectMembersTable).shape.creationTimestamp,
    blocked: z.boolean(),
    departments: z.array(departmentRefSchema),
    // the project's issues assigned to them, and how many of the open ones are past due
    issues: kindCountsSchema,
    late: z.number(),
  }),
)

// a department of the project, with its statuses in board order; its issues use those
export const projectDepartmentSchema = zodToJsonSchema(
  "projectDepartmentSchema",
  z.object({
    department: departmentRefSchema,
    statuses: z.array(selectSchema(issueStatusesTable).pick({ id: true, name: true, kind: true })),
    // what the project's issues in this department use, for its filter chips: by name
    issueTypes: z.array(z.object({ id: z.number(), name: z.string() })),
    assignees: z.array(z.object({ id: z.number(), name: z.string() })),
  }),
)

// what the Overview tab shows. Fields of `overdue`, `activity` and `attention` that a `kind` doesn't use are null
export const projectOverviewSchema = zodToJsonSchema(
  "projectOverviewSchema",
  z.object({
    progress: z.array(z.object({ department: departmentRefSchema, counts: kindCountsSchema })),
    overdue: z.array(z.object({
      kind: z.enum(["ISSUE", "CHECKLIST"]),
      id: z.number(),
      issueId: z.number(),
      title: z.string(),
      priority: selectSchema(issuesTable).shape.priority.nullable(),
      department: departmentRefSchema,
      due: z.string(),
    })),
    activity: z.array(z.object({
      id: z.number(),
      kind: z.enum(["STATUS_CHANGED", "MOVED_INTO_PROJECT"]),
      actor: z.string(),
      at: z.string(),
      issueTitle: z.string(),
      status: z.string().nullable(),
    })),
    attention: z.array(z.object({
      id: z.string(),
      kind: z.enum(["OVERDUE", "MENTION", "ASSIGNED", "CHECKLIST"]),
      issueId: z.number(),
      title: z.string(),
      department: departmentRefSchema,
      actor: z.string().nullable(),
      at: z.string().nullable(),
      due: z.string().nullable(),
    })),
    moreAttention: z.number(),
  }),
)

// who sees a project without being in it, and who in each department doesn't see it at all
export const projectAudienceSchema = zodToJsonSchema(
  "projectAudienceSchema",
  z.object({
    orgAdmins: z.array(personSchema),
    leadAdmins: z.array(personSchema),
    hidden: z.array(z.object({ department: departmentRefSchema, hidden: z.number(), total: z.number() })),
  }),
)

export const schemas = [projectSummarySchema, projectMemberSchema, projectDepartmentSchema, projectOverviewSchema, projectAudienceSchema]
