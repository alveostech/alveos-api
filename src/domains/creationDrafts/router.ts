import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerCreateOrganizationDraftRoute from "./createOrganizationDraft"
import registerCreateProjectDraftRoute from "./createProjectDraft"
import registerGetCreationDraftRoute from "./getCreationDraft"
import registerDiscardCreationDraftRoute from "./discardCreationDraft"
import registerCreateCreationDraftFileRoute from "./createCreationDraftFile"
import registerConfirmCreationDraftFileUploadRoute from "./confirmCreationDraftFileUpload"
import registerDeleteCreationDraftFileRoute from "./deleteCreationDraftFile"
import registerSendCreationDraftMessageStreamRoute from "./sendCreationDraftMessageStream"
import registerUpdateCreationDraftProposalRoute from "./updateCreationDraftProposal"
import registerConfirmOrganizationDraftRoute from "./confirmOrganizationDraft"
import registerConfirmProjectDraftRoute from "./confirmProjectDraft"
import registerCreateIssueDraftRoute from "./createIssueDraft"
import registerAnalyzeIssueDraftRoute from "./analyzeIssueDraft"

// Creating an organization or a project from files and a conversation with the language model,
// or filling in a new issue from one file
const prefix = "/creation-drafts"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))

  server.register(async instance => {
    registerCreateOrganizationDraftRoute(instance)
    registerCreateProjectDraftRoute(instance)
    registerGetCreationDraftRoute(instance)
    registerDiscardCreationDraftRoute(instance)
    registerCreateCreationDraftFileRoute(instance)
    registerConfirmCreationDraftFileUploadRoute(instance)
    registerDeleteCreationDraftFileRoute(instance)
    registerSendCreationDraftMessageStreamRoute(instance)
    registerUpdateCreationDraftProposalRoute(instance)
    registerConfirmOrganizationDraftRoute(instance)
    registerConfirmProjectDraftRoute(instance)
    registerCreateIssueDraftRoute(instance)
    registerAnalyzeIssueDraftRoute(instance)
  }, { prefix })
}
