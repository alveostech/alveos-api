import { JsonSchemaFastifyInstance } from "$types"
import registerLoginRoute from "./login"
import registerLogoutRoute from "./logout"
import registerMeRoute from "./me"
import registerGetInviteRoute from "./getInvite"
import registerCompleteAccountRoute from "./completeAccount"
import registerRequestPasswordResetRoute from "./requestPasswordReset"
import registerResetPasswordRoute from "./resetPassword"
import registerSignUpRoute from "./signUp"

const prefix = "/auth"

// Accounts come from a sign-up (signUp) or an invite (organizations/inviteOrganizationUser, staff/inviteStaff):
// both email a link to the complete-account page, which sets the name and password
export default (server: JsonSchemaFastifyInstance) => {
  server.register(async instance => {
    registerLoginRoute(instance)
    registerLogoutRoute(instance)
    registerMeRoute(instance)
    registerGetInviteRoute(instance)
    registerCompleteAccountRoute(instance)
    registerRequestPasswordResetRoute(instance)
    registerResetPasswordRoute(instance)
    registerSignUpRoute(instance)
  }, { prefix })
}
