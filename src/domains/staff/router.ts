import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerListStaffRoute from "./listStaff"
import registerInviteStaffRoute from "./inviteStaff"
import registerResendStaffInviteRoute from "./resendStaffInvite"
import registerRevokeStaffRoute from "./revokeStaff"
import registerListStaffAuditLogRoute from "./listStaffAuditLog"
import registerListAiModelPricesRoute from "./listAiModelPrices"
import registerSetAiModelPriceRoute from "./setAiModelPrice"
import registerGetPlatformOverviewRoute from "./getPlatformOverview"
import registerListPlatformOrganizationsRoute from "./listPlatformOrganizations"
import registerGetPlatformOrganizationUsageRoute from "./getPlatformOrganizationUsage"
import registerListPlatformUsersRoute from "./listPlatformUsers"
import registerGetPlatformAiUsageRoute from "./getPlatformAiUsage"
import registerStaffBlockUserRoute from "./staffBlockUser"
import registerStaffUnblockUserRoute from "./staffUnblockUser"
import registerStaffBlockOrganizationRoute from "./staffBlockOrganization"
import registerStaffUnblockOrganizationRoute from "./staffUnblockOrganization"
import registerListAiPromptsRoute from "./listAiPrompts"
import registerGetAiPromptHistoryRoute from "./getAiPromptHistory"
import registerSaveAiPromptDraftRoute from "./saveAiPromptDraft"
import registerPreviewAiPromptRoute from "./previewAiPrompt"
import registerActivateAiPromptVersionRoute from "./activateAiPromptVersion"
import registerResetAiPromptToDefaultRoute from "./resetAiPromptToDefault"
import registerSetOrganizationCreditPlanRoute from "./setOrganizationCreditPlan"
import registerGrantOrganizationCreditsRoute from "./grantOrganizationCredits"
import registerListOrganizationCreditGrantsRoute from "./listOrganizationCreditGrants"

// The staff dashboard's routes: Alveos staff only, across every organization
const prefix = "/staff"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))

  server.register(async instance => {
    registerListStaffRoute(instance)
    registerInviteStaffRoute(instance)
    registerResendStaffInviteRoute(instance)
    registerRevokeStaffRoute(instance)
    registerListStaffAuditLogRoute(instance)
    registerListAiModelPricesRoute(instance)
    registerSetAiModelPriceRoute(instance)
    registerGetPlatformOverviewRoute(instance)
    registerListPlatformOrganizationsRoute(instance)
    registerGetPlatformOrganizationUsageRoute(instance)
    registerListPlatformUsersRoute(instance)
    registerGetPlatformAiUsageRoute(instance)
    registerStaffBlockUserRoute(instance)
    registerStaffUnblockUserRoute(instance)
    registerStaffBlockOrganizationRoute(instance)
    registerStaffUnblockOrganizationRoute(instance)
    registerListAiPromptsRoute(instance)
    registerGetAiPromptHistoryRoute(instance)
    registerSaveAiPromptDraftRoute(instance)
    registerPreviewAiPromptRoute(instance)
    registerActivateAiPromptVersionRoute(instance)
    registerResetAiPromptToDefaultRoute(instance)
    registerSetOrganizationCreditPlanRoute(instance)
    registerGrantOrganizationCreditsRoute(instance)
    registerListOrganizationCreditGrantsRoute(instance)
  }, { prefix })
}
