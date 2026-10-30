import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerListDepartmentIssuesRoute from "./listDepartmentIssues"
import registerListMyIssuesRoute from "./listMyIssues"
import registerListDepartmentIssueLabelsRoute from "./listDepartmentIssueLabels"
import registerGetIssueRoute from "./getIssue"
import registerCreateIssueRoute from "./createIssue"
import registerUpdateIssueRoute from "./updateIssue"
import registerPostIssueMessageRoute from "./postIssueMessage"
import registerCreateIssueAttachmentRoute from "./createIssueAttachment"
import registerConfirmIssueAttachmentUploadRoute from "./confirmIssueAttachmentUpload"
import registerGetIssueAttachmentDownloadUrlRoute from "./getIssueAttachmentDownloadUrl"
import registerListMyMentionsRoute from "./listMyMentions"
import registerMarkMentionsReadRoute from "./markMentionsRead"
import registerCreateIssueChecklistItemRoute from "./createIssueChecklistItem"
import registerUpdateIssueChecklistItemRoute from "./updateIssueChecklistItem"
import registerSetIssueChecklistItemDoneRoute from "./setIssueChecklistItemDone"
import registerListMyChecklistItemsRoute from "./listMyChecklistItems"
import registerSetIssueFieldValueRoute from "./setIssueFieldValue"
import registerListMyTriageIssuesRoutes from "./listMyTriageIssues"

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
    registerPostIssueMessageRoute(instance)
    registerCreateIssueAttachmentRoute(instance)
    registerConfirmIssueAttachmentUploadRoute(instance)
    registerGetIssueAttachmentDownloadUrlRoute(instance)
    registerListMyMentionsRoute(instance)
    registerMarkMentionsReadRoute(instance)
    registerCreateIssueChecklistItemRoute(instance)
    registerUpdateIssueChecklistItemRoute(instance)
    registerSetIssueChecklistItemDoneRoute(instance)
    registerListMyChecklistItemsRoute(instance)
    registerSetIssueFieldValueRoute(instance)
    registerListMyTriageIssuesRoutes(instance)
  }, { prefix })
}
