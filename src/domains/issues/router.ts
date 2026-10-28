import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerListDepartmentIssuesRoute from "./listDepartmentIssues"
import registerListMyIssuesRoute from "./listMyIssues"
import registerListDepartmentIssueLabelsRoute from "./listDepartmentIssueLabels"
import registerGetIssueRoute from "./getIssue"
import registerCreateIssueRoute from "./createIssue"
import registerUpdateIssueRoute from "./updateIssue"

const prefix = "/issues"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))

  server.register(async instance => {
    registerListDepartmentIssuesRoute(instance)
    registerListMyIssuesRoute(instance)
    registerListDepartmentIssueLabelsRoute(instance)
    registerGetIssueRoute(instance)
    registerCreateIssueRoute(instance)
    registerUpdateIssueRoute(instance)
  }, { prefix })
}
