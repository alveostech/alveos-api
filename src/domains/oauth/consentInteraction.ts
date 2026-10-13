import { JsonSchemaFastifyInstance } from "$types"
import { isOauthScope, OAUTH_SCOPE } from "$types/oauth"
import { requireAuth } from "$utils/auth/securityHook"
import { oidcProvider } from "$utils/oidc/provider"
import { loadInteraction, messageResponse } from "./interaction"
import { oauthRedirectSchema } from "./schema"

type ConsentDetails = {
  missingOIDCScope?: string[]
  missingOIDCClaims?: string[]
  missingResourceScopes?: Record<string, string[]>
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/interaction/consent",
    config: { security: requireAuth() },
    schema: {
      tags: ["oauth"],
      operationId: "consentOauthInteraction",
      summary: "Grant the client the selected scopes and reject the others",
      body: {
        type: "object",
        properties: {
          uid: { type: "string" },
          // the scopes the user ticked; the ones left out are rejected
          scopes: { type: "array", items: { type: "string", enum: Object.values(OAUTH_SCOPE) }, uniqueItems: true },
        },
        required: ["uid", "scopes"],
        additionalProperties: false,
      },
      response: {
        200: oauthRedirectSchema,
        403: messageResponse,
        404: messageResponse,
      },
    },
    handler: async(req, reply) => {
      const interaction = await loadInteraction(req, reply, req.body.uid)
      if (interaction?.prompt.name !== "consent" || !interaction.session) {
        return reply.status(404).send({ message: "This authorization request is expired or doesn't exist" })
      }

      const { accountId } = interaction.session
      if (accountId !== String(req.user?.id)) {
        return reply.status(403).send({ message: "This authorization request belongs to another account" })
      }

      const clientId = interaction.params.client_id as string
      const grant = (interaction.grantId ? await oidcProvider.Grant.find(interaction.grantId) : undefined)
        ?? new oidcProvider.Grant({ accountId, clientId })

      const selected = new Set<string>(req.body.scopes)
      // only our data scopes are the user's choice: protocol ones (openid, offline_access) go through
      const isApproved = (scope: string) => !isOauthScope(scope) || selected.has(scope)

      const details = interaction.prompt.details as ConsentDetails
      const missingOIDCScope = details.missingOIDCScope ?? []
      grant.addOIDCScope(missingOIDCScope.filter(isApproved).join(" "))
      grant.rejectOIDCScope(missingOIDCScope.filter(scope => !isApproved(scope)).join(" "))

      if (details.missingOIDCClaims?.length) {
        grant.addOIDCClaims(details.missingOIDCClaims)
      }

      for (const [resource, scopes] of Object.entries(details.missingResourceScopes ?? {})) {
        // added even when nothing is approved: the resource itself (the MCP server) is granted, and
        // its scope-free tools (`whoami`) stay usable
        grant.addResourceScope(resource, scopes.filter(isApproved).join(" "))
        grant.rejectResourceScope(resource, scopes.filter(scope => !isApproved(scope)).join(" "))
      }

      const grantId = await grant.save()
      const redirectTo = await oidcProvider.interactionResult(req.raw, reply.raw, {
        consent: { grantId },
      }, { mergeWithLastSubmission: true })
      return reply.send({ redirectTo })
    },
  })
}
