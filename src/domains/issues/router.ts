import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerListDepartmentIssuesRoute from "./listDepartmentIssues"
import registerListOrganizationIssuesRoute from "./listOrganizationIssues"
import registerListProjectIssuesRoute from "./listProjectIssues"
import registerGetIssueEditOptionsRoute from "./getIssueEditOptions"
import registerListMyIssuesRoute from "./listMyIssues"
import registerListDepartmentIssueLabelsRoute from "./listDepartmentIssueLabels"
import registerGetIssueRoute from "./getIssue"
import registerListIssueRelatedKnowledgeRoute from "./listIssueRelatedKnowledge"
import registerCreateIssueArticleDraftRoute from "./createIssueArticleDraft"
import registerListSimilarIssuesRoute from "./listSimilarIssues"
import registerFindSimilarIssuesRoute from "./findSimilarIssues"
import registerListDepartmentRecurringProblemsRoute from "./listDepartmentRecurringProblems"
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
import registerShareIssueRoute from "./shareIssue"
import registerUnshareIssueRoute from "./unshareIssue"
import registerListIssueShareCandidatesRoute from "./listIssueShareCandidates"
import registerListMySharedIssuesRoute from "./listMySharedIssues"
import registerListIssueTransferTargetsRoute from "./listIssueTransferTargets"
import registerTransferIssueRoute from "./transferIssue"
import registerGetDepartmentOverviewRoute from "./getDepartmentOverview"
import registerDraftIssueReplyRoute from "./draftIssueReply"
import registerCreateIssueSourceRoute from "./createIssueSource"
import registerListIssueSourcesRoute from "./listIssueSources"
import registerRetryIssueSourceRoute from "./retryIssueSource"
import registerNameIssueSourceSpeakersRoute from "./nameIssueSourceSpeakers"
import registerSaveIssueSourceDraftRoute from "./saveIssueSourceDraft"
import registerApplyIssueSourceRoute from "./applyIssueSource"
import registerListMySourcesToReviewRoute from "./listMySourcesToReview"

const prefix = "/issues"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))

  server.register(async instance => {
    registerListDepartmentIssuesRoute(instance)
    registerListOrganizationIssuesRoute(instance)
    registerListProjectIssuesRoute(instance)
    registerGetIssueEditOptionsRoute(instance)
    registerListMyIssuesRoute(instance)
    registerListDepartmentIssueLabelsRoute(instance)
    registerGetIssueRoute(instance)
    registerCreateIssueRoute(instance)
    registerUpdateIssueRoute(instance)
    registerPostIssueMessageRoute(instance)
    registerCreateIssueAttachmentRoute(instance)
    registerConfirmIssueAttachmentUploadRoute(instance)
    registerDraftIssueReplyRoute(instance)
    registerCreateIssueSourceRoute(instance)
    registerListIssueSourcesRoute(instance)
    registerRetryIssueSourceRoute(instance)
    registerNameIssueSourceSpeakersRoute(instance)
    registerSaveIssueSourceDraftRoute(instance)
    registerApplyIssueSourceRoute(instance)
    registerListMySourcesToReviewRoute(instance)
    registerGetIssueAttachmentDownloadUrlRoute(instance)
    registerListMyMentionsRoute(instance)
    registerMarkMentionsReadRoute(instance)
    registerCreateIssueChecklistItemRoute(instance)
    registerUpdateIssueChecklistItemRoute(instance)
    registerSetIssueChecklistItemDoneRoute(instance)
    registerListMyChecklistItemsRoute(instance)
    registerSetIssueFieldValueRoute(instance)
    registerListMyTriageIssuesRoutes(instance)
    registerShareIssueRoute(instance)
    registerUnshareIssueRoute(instance)
    registerListIssueShareCandidatesRoute(instance)
    registerListMySharedIssuesRoute(instance)
    registerListIssueTransferTargetsRoute(instance)
    registerTransferIssueRoute(instance)
    registerGetDepartmentOverviewRoute(instance)
    registerListIssueRelatedKnowledgeRoute(instance)
    registerCreateIssueArticleDraftRoute(instance)
    registerListSimilarIssuesRoute(instance)
    registerFindSimilarIssuesRoute(instance)
    registerListDepartmentRecurringProblemsRoute(instance)
  }, { prefix })
}
