import { JsonSchemaFastifyInstance } from "$types"
import { requireAuth } from "$utils/auth/securityHook"
import { oidcProvider } from "$utils/oidc/provider"
import { interactionBody, loadInteraction, messageResponse } from "./interaction"
import { oauthRedirectSchema } from "./schema"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/interaction/login",
    config: { security: requireAuth() },
    schema: {
      tags: ["oauth"],
      operationId: "loginOauthInteraction",
      summary: "Complete the login prompt of an OAuth authorization request with the signed-in user",
      body: interactionBody,
      response: {
        200: oauthRedirectSchema,
        404: messageResponse,
      },
    },
    handler: async(req, reply) => {
      const interaction = await loadInteraction(req, reply, req.body.uid)
      if (interaction?.prompt.name !== "login" || !req.user) {
        return reply.status(404).send({ message: "This authorization request is expired or doesn't exist" })
      }

      // the app session is the login: the OIDC session is opened for the same account
      const redirectTo = await oidcProvider.interactionResult(req.raw, reply.raw, {
        login: { accountId: String(req.user.id) },
      })
      return reply.send({ redirectTo })
    },
  })
}
