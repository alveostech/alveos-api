import { JsonSchemaFastifyInstance } from "$types"
import { requireAuth } from "$utils/auth/securityHook"
import { oidcProvider } from "$utils/oidc/provider"
import { interactionBody, loadInteraction, messageResponse } from "./interaction"
import { oauthRedirectSchema } from "./schema"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/interaction/abort",
    config: { security: requireAuth() },
    schema: {
      tags: ["oauth"],
      operationId: "abortOauthInteraction",
      summary: "Deny an OAuth authorization request: the client gets an access_denied error",
      body: interactionBody,
      response: {
        200: oauthRedirectSchema,
        404: messageResponse,
      },
    },
    handler: async(req, reply) => {
      const interaction = await loadInteraction(req, reply, req.body.uid)
      if (!interaction) {
        return reply.status(404).send({ message: "This authorization request is expired or doesn't exist" })
      }

      const redirectTo = await oidcProvider.interactionResult(req.raw, reply.raw, {
        error: "access_denied",
        error_description: "The user denied the authorization request",
      }, { mergeWithLastSubmission: false })
      return reply.send({ redirectTo })
    },
  })
}
