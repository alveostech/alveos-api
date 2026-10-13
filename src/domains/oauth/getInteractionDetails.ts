import { JsonSchemaFastifyInstance } from "$types"
import { isOauthScope, type OAUTH_SCOPE } from "$types/oauth"
import { requireAuth } from "$utils/auth/securityHook"
import { oidcProvider } from "$utils/oidc/provider"
import { interactionBody, loadInteraction, messageResponse } from "./interaction"
import { oauthInteractionSchema } from "./schema"

type MissingScopes = {
  missingOIDCScope?: string[]
  missingResourceScopes?: Record<string, string[]>
}

/** The data scopes the consent prompt is waiting on, wherever the provider classified them. */
const missingOauthScopes = (details: MissingScopes): OAUTH_SCOPE[] => {
  const missing = [...details.missingOIDCScope ?? [], ...Object.values(details.missingResourceScopes ?? {}).flat()]
  return [...new Set(missing.filter(isOauthScope))]
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/interaction/details",
    // the frontend sends signed-out users to /login first, then back to the authorization page
    config: { security: requireAuth() },
    schema: {
      tags: ["oauth"],
      operationId: "getOauthInteractionDetails",
      summary: "Get the pending OAuth authorization request (client, prompt, scopes to consent to)",
      body: interactionBody,
      response: {
        200: oauthInteractionSchema,
        403: messageResponse,
        404: messageResponse,
      },
    },
    handler: async(req, reply) => {
      const interaction = await loadInteraction(req, reply, req.body.uid)
      if (!interaction) {
        return reply.status(404).send({ message: "This authorization request is expired or doesn't exist" })
      }

      // the OIDC session was opened by another account than the one now signed in to the app
      // (before the login prompt it's anonymous: no `accountId` yet)
      const sessionAccountId = interaction.session?.accountId
      if (sessionAccountId && sessionAccountId !== String(req.user?.id)) {
        return reply.status(403).send({ message: "This authorization request belongs to another account" })
      }

      const clientId = interaction.params.client_id as string
      const client = await oidcProvider.Client.find(clientId)
      const prompt = interaction.prompt.name === "login" ? "login" : "consent"

      return reply.send({
        uid: interaction.uid,
        prompt,
        client: { id: clientId, name: client?.clientName ?? clientId },
        scopes: prompt === "consent" ? missingOauthScopes(interaction.prompt.details as MissingScopes) : [],
      })
    },
  })
}
