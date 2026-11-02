import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerListIssueViewsRoute from "./listIssueViews"
import registerCreateIssueViewRoute from "./createIssueView"
import registerUpdateIssueViewRoute from "./updateIssueView"
import registerDeleteIssueViewRoute from "./deleteIssueView"

const prefix = "/issue-views"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))

  server.register(async instance => {
    registerListIssueViewsRoute(instance)
    registerCreateIssueViewRoute(instance)
    registerUpdateIssueViewRoute(instance)
    registerDeleteIssueViewRoute(instance)
  }, { prefix })
}
