import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerListStaffRoute from "./listStaff"
import registerInviteStaffRoute from "./inviteStaff"
import registerResendStaffInviteRoute from "./resendStaffInvite"
import registerRevokeStaffRoute from "./revokeStaff"
import registerListStaffAuditLogRoute from "./listStaffAuditLog"
import registerListAiModelPricesRoute from "./listAiModelPrices"
import registerSetAiModelPriceRoute from "./setAiModelPrice"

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
  }, { prefix })
}
