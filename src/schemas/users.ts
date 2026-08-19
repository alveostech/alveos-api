import { usersTable } from "$schemas/UsersTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"
import { z } from "zod"

const userSelectSchema = selectSchema(usersTable)

export const userSchema = zodToJsonSchema(userSelectSchema)

// example: fewer columns exposed (e.g. for a route that shouldn't leak everything)
export const userRestrictedSchema = zodToJsonSchema(
  userSelectSchema.pick({ id: true, name: true }),
)

// example: extra, non-table fields added on top
export const userExtendedSchema = zodToJsonSchema(
  userSelectSchema.extend({ displayName: z.string() }),
)
