import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerListIssueTypesRoute from "./listIssueTypes"
import registerCreateIssueTypeRoute from "./createIssueType"
import registerUpdateIssueTypeRoute from "./updateIssueType"
import registerSetIssueTypeArchivedRoute from "./setIssueTypeArchived"
import registerSetIssueTypeFieldsRoute from "./setIssueTypeFields"

const prefix = "/issue-types"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))

  server.register(async instance => {
    registerListIssueTypesRoute(instance)
    registerCreateIssueTypeRoute(instance)
    registerUpdateIssueTypeRoute(instance)
    registerSetIssueTypeArchivedRoute(instance)
    registerSetIssueTypeFieldsRoute(instance)
  }, { prefix })
}
