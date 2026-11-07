import { z } from "zod"
import { organizationsTable, staffAuditLogTable, usersTable } from "$schemas"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"

const userSelectSchema = selectSchema(usersTable)

// a staff member as the staff list shows them: `accountCompleted: false` is a pending invite
const staffMemberZod = userSelectSchema.pick({
  id: true,
  name: true,
  email: true,
  avatarColor: true,
  accountCompleted: true,
  blocked: true,
  creationTimestamp: true,
})

export const staffMemberSchema = zodToJsonSchema("staffMemberSchema", staffMemberZod)

// one line of the staff audit log; `details`' shape depends on `action` (see StaffAuditDetails).
// Who and what it's about are null once deleted
const staffAuditEntryZod = selectSchema(staffAuditLogTable)
  .omit({ actorId: true, targetUserId: true, targetOrganizationId: true })
  .extend({
    details: z.record(z.string(), z.unknown()),
    actor: userSelectSchema.pick({ id: true, name: true }).nullable(),
    targetUser: userSelectSchema.pick({ id: true, name: true, email: true }).nullable(),
    targetOrganization: selectSchema(organizationsTable).pick({ id: true, name: true }).nullable(),
  })

export const staffAuditEntrySchema = zodToJsonSchema("staffAuditEntrySchema", staffAuditEntryZod)

export const schemas = [staffMemberSchema, staffAuditEntrySchema]

/** The `pagination` of every paginated staff listing, as `paginatedList` returns it. */
export const paginationSchema = {
  type: "object",
  properties: {
    page: { type: "number" },
    totalPages: { type: "number" },
    totalItems: { type: "number" },
    nItems: { type: "number" },
  },
  required: ["page", "totalPages", "totalItems", "nItems"],
} as const
