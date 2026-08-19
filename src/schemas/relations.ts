import { defineRelations } from "drizzle-orm"
import * as schemas from "."

const relations = defineRelations(schemas, _r => ({
  usersTable: {},
}))

export default relations
