import { defineRelations } from "drizzle-orm"
import * as schemas from "."

const relations = defineRelations(schemas, r => ({
  usersTable: {
    sessions: r.many.sessionsTable({
      from: r.usersTable.id,
      to: r.sessionsTable.userId,
    }),
  },
  sessionsTable: {
    user: r.one.usersTable({
      from: r.sessionsTable.userId,
      to: r.usersTable.id,
    }),
  },
}))

export default relations
