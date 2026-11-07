import { JsonSchemaFastifyInstance } from "$types"
import { authRateLimit, tooManyRequestsSchema } from "$utils/auth/rateLimit"
import { requireGuest } from "$utils/auth/securityHook"
import { ACCOUNT_ROLE } from "$types/users"
import service from "$utils/service"
import { findInvite, invalidCodeSchema } from "./invites"

const organizationUsersService = service("organizationUsers")

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/invite",
    // signed out only: the code from the email is the credential
    config: { security: requireGuest(), rateLimit: authRateLimit },
    schema: {
      tags: ["auth"],
      operationId: "getInvite",
      summary: "What an invite link is for: who's invited, to which organizations, and whether to the Alveos staff",
      body: {
        type: "object",
        properties: {
          code: { type: "string", maxLength: 255 },
        },
        required: ["code"],
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            email: { type: "string" },
            // as the admin typed it: a suggestion they can change
            name: { type: "string" },
            organizations: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "number" },
                  name: { type: "string" },
                },
                required: ["id", "name"],
                additionalProperties: false,
              },
            },
            // invited to the Alveos staff (possibly besides organizations)
            staff: { type: "boolean" },
          },
          required: ["email", "name", "organizations", "staff"],
          additionalProperties: false,
        },
        404: invalidCodeSchema,
        429: tooManyRequestsSchema,
      },
    },
    handler: async(req, reply) => {
      const invite = await findInvite(req.body.code)
      if (invite.reason) {
        return reply.status(404).send({ reason: invite.reason })
      }

      const memberships = await organizationUsersService.list({
        where: { userId: invite.user.id },
        with: { organization: { columns: { id: true, name: true } } },
      })

      return reply.send({
        email: invite.user.email,
        name: invite.user.name,
        organizations: memberships.flatMap(({ organization }) => (organization ? [organization] : [])),
        staff: invite.user.role === ACCOUNT_ROLE.STAFF,
      })
    },
  })
}
