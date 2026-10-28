import { issuesTable } from "$schemas/IssuesTable"
import { issueEventsTable } from "$schemas/IssueEventsTable"
import { issueStatusesTable } from "$schemas/IssueStatusesTable"
import { issueTypesTable } from "$schemas/IssueTypesTable"
import { departmentsTable } from "$schemas/DepartmentsTable"
import { usersTable } from "$schemas/UsersTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"
import { z } from "zod"

const personSchema = selectSchema(usersTable).pick({ id: true, name: true, avatarColor: true })

// an issue as boards and lists show it: its own fields, plus what it points to, resolved
const issueListItemZod = selectSchema(issuesTable).omit({ description: true }).extend({
  // <department issuePrefix>-<number>, e.g. SUP-12
  key: z.string(),
  department: selectSchema(departmentsTable).pick({ id: true, name: true }),
  type: selectSchema(issueTypesTable).pick({ id: true, name: true, color: true }),
  status: selectSchema(issueStatusesTable).pick({ id: true, name: true, kind: true }),
  assignee: personSchema.nullable(),
})

export const issueListItemSchema = zodToJsonSchema("issueListItemSchema", issueListItemZod)

// one line of the activity log; `payload`'s shape depends on `kind` (see IssueEventPayloads)
const issueEventZod = selectSchema(issueEventsTable).omit({ issueId: true, actorId: true }).extend({
  payload: z.record(z.string(), z.unknown()),
  actor: personSchema.nullable(),
})

export const issueEventSchema = zodToJsonSchema("issueEventSchema", issueEventZod)

// everything the issue page shows; events refer to statuses and people by id, resolved in `refs`
export const issueDetailSchema = zodToJsonSchema(
  "issueDetailSchema",
  issueListItemZod.extend({
    description: z.string(),
    creator: personSchema.nullable(),
    events: z.array(issueEventZod),
    refs: z.object({
      statuses: z.array(selectSchema(issueStatusesTable).pick({ id: true, name: true, kind: true })),
      people: z.array(personSchema),
    }),
  }),
)

export const schemas = [issueListItemSchema, issueEventSchema, issueDetailSchema]
