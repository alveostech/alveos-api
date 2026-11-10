import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerListOrganizationsRoute from "./listOrganizations"
import registerGetOrganizationRoute from "./getOrganization"
import registerListOrganizationUsersRoute from "./listOrganizationUsers"
import registerUpdateOrganizationUserRoute from "./updateOrganizationUser"
import registerSetOrganizationUserDepartmentsRoute from "./setOrganizationUserDepartments"
import registerRemoveOrganizationUserRoute from "./removeOrganizationUser"
import registerGetOrganizationSummaryRoute from "./getOrganizationSummary"
import registerInviteOrganizationUserRoute from "./inviteOrganizationUser"
import registerResendOrganizationInviteRoute from "./resendOrganizationInvite"
import registerGetOrganizationAiUsageRoute from "./getOrganizationAiUsage"
import registerGetOrganizationCreditsRoute from "./getOrganizationCredits"
import registerUpdateOrganizationSettingsRoute from "./updateOrganizationSettings"

const prefix = "/organizations"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))

  server.register(async instance => {
    registerListOrganizationsRoute(instance)
    registerGetOrganizationRoute(instance)
    registerListOrganizationUsersRoute(instance)
    registerUpdateOrganizationUserRoute(instance)
    registerSetOrganizationUserDepartmentsRoute(instance)
    registerRemoveOrganizationUserRoute(instance)
    registerGetOrganizationSummaryRoute(instance)
    registerInviteOrganizationUserRoute(instance)
    registerResendOrganizationInviteRoute(instance)
    registerGetOrganizationAiUsageRoute(instance)
    registerGetOrganizationCreditsRoute(instance)
    registerUpdateOrganizationSettingsRoute(instance)
  }, { prefix })
}
