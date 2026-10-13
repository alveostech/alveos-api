import { JsonSchemaFastifyInstance } from "$types"
import { schemas } from "./schema"
import registerGetInteractionDetailsRoute from "./getInteractionDetails"
import registerLoginInteractionRoute from "./loginInteraction"
import registerConsentInteractionRoute from "./consentInteraction"
import registerAbortInteractionRoute from "./abortInteraction"

const prefix = "/oauth"

// The OIDC provider's interactions (login, consent), driven by the frontend's /oauth/authorize page.
// The provider's own endpoints (authorize, token, jwks, ...) are mounted under /oidc ($utils/oidc/provider).
export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))

  server.register(async instance => {
    registerGetInteractionDetailsRoute(instance)
    registerLoginInteractionRoute(instance)
    registerConsentInteractionRoute(instance)
    registerAbortInteractionRoute(instance)
  }, { prefix })
}
