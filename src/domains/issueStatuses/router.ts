import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerListIssueStatusesRoute from "./listIssueStatuses"
import registerCreateIssueStatusRoute from "./createIssueStatus"
import registerUpdateIssueStatusRoute from "./updateIssueStatus"
import registerMoveIssueStatusRoute from "./moveIssueStatus"
import registerDeleteIssueStatusRoute from "./deleteIssueStatus"

const prefix = "/issue-statuses"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))

  server.register(async instance => {
    registerListIssueStatusesRoute(instance)
    registerCreateIssueStatusRoute(instance)
    registerUpdateIssueStatusRoute(instance)
    registerMoveIssueStatusRoute(instance)
    registerDeleteIssueStatusRoute(instance)
  }, { prefix })
}
