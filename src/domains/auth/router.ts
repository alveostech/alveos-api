import { JsonSchemaFastifyInstance } from "$types"
import registerLoginRoute from "./login"
import registerLogoutRoute from "./logout"
import registerMeRoute from "./me"
import registerGetInviteRoute from "./getInvite"
import registerCompleteAccountRoute from "./completeAccount"
import registerRequestPasswordResetRoute from "./requestPasswordReset"
import registerResetPasswordRoute from "./resetPassword"

const prefix = "/auth"

// No signup: accounts are created by an organization admin's invite (organizations/inviteOrganizationUser)
export default (server: JsonSchemaFastifyInstance) => {
  server.register(async instance => {
    registerLoginRoute(instance)
    registerLogoutRoute(instance)
    registerMeRoute(instance)
    registerGetInviteRoute(instance)
    registerCompleteAccountRoute(instance)
    registerRequestPasswordResetRoute(instance)
    registerResetPasswordRoute(instance)
  }, { prefix })
}
