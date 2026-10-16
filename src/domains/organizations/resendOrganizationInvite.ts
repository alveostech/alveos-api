import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import { CODE_TYPE } from "$types/codes"
import service from "$utils/service"
import { transaction } from "$utils/drizzle/transaction"
import { createCode } from "$utils/auth/codes"
import { appLinks } from "$utils/appLinks"
import { sendTemplateEmail } from "$emails/index"
import { fail, ok } from "$utils/actionResult"

const usersService = service("users")
const organizationsService = service("organizations")
const organizationUsersService = service("organizationUsers")

type ResendOrganizationInviteInput = {
  /** The name the invite email is sent on behalf of. */
  inviterName: string
  organizationId: number
  userId: number
}

/** Sends a pending member a new invite link (the previous one stops working); shared by the route and the MCP tool. */
export const resendOrganizationInvite = async({ inviterName, organizationId, userId }: ResendOrganizationInviteInput) => {
  const [membership] = await organizationUsersService.list({ where: { organizationId, userId }, limit: 1 })
  const user = membership ? await usersService.get(userId) : null
  // only someone who hasn't completed their account has an invite to resend
  if (!user || user.accountCompleted) {
    return fail(404, `No pending invite for user ${userId} in this organization`)
  }

  const organization = await organizationsService.getOrFail(organizationId)

  // a failed send keeps the previous link working
  await transaction(async() => {
    const code = await createCode(user.id, CODE_TYPE.INVITE)
    await sendTemplateEmail({
      to: user.email,
      template: "InviteUserEmail",
      params: { inviterName, organizationName: organization.name, inviteLink: appLinks.completeAccount(code) },
    })
  })

  return ok({ userId })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/resend-invite",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["organizations"],
      operationId: "resendOrganizationInvite",
      summary: "Send a pending member a new invite link; the previous one stops working",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: {
              targetOrganizationId: { type: "number" },
            },
            required: ["targetOrganizationId"],
          },
          userId: { type: "number" },
        },
        required: ["handler", "userId"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            userId: { type: "number" },
          },
          required: ["userId"],
          additionalProperties: false,
        },
        404: {
          type: "object",
          properties: {
            message: { type: "string" },
          },
          required: ["message"],
          additionalProperties: false,
        },
      },
    },
    handler: async(req, reply) => {
      const result = await resendOrganizationInvite({
        inviterName: req.user?.name ?? "",
        organizationId: req.body.handler.targetOrganizationId,
        userId: req.body.userId,
      })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
