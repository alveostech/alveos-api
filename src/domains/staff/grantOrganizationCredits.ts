import { organizationCreditsSchema } from "$domains/organizations/getOrganizationCredits"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { STAFF_AUDIT_ACTION } from "$types/staff"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import { forgetOrganizationCredits, getOrganizationCredits } from "$utils/credits"
import { transaction } from "$utils/drizzle"
import service from "$utils/service"
import { recordStaffAction } from "$utils/staffAudit"

const organizationsService = service("organizations")
const creditGrantsService = service("creditGrants")

const MAX_GRANT = 10_000_000

/** Tops up an organization's AI credits for this month (UTC), on top of its allowance; not carried over. */
export const grantOrganizationCredits = async({ actorId, organizationId, credits, reason }: { actorId: number, organizationId: number, credits: number, reason: string }) => {
  if (!await organizationsService.get(organizationId)) {
    return fail(404, `Organization ${organizationId} not found`)
  }
  await transaction(async() => {
    const grant = await creditGrantsService.insert({ organizationId, credits, reason, authorId: actorId })
    await recordStaffAction({ actorId, action: STAFF_AUDIT_ACTION.CREDITS_GRANTED, targetOrganizationId: organizationId, details: { credits, reason, grantId: grant.id } })
  })
  forgetOrganizationCredits(organizationId)
  const updated = await getOrganizationCredits(organizationId)
  return updated ? ok(updated) : fail(404, `Organization ${organizationId} not found`)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/credits/grant",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "grantOrganizationCredits",
      summary: "Top up an organization's AI credits for this month",
      body: {
        type: "object",
        properties: {
          organizationId: { type: "number" },
          credits: { type: "integer", minimum: 1, maximum: MAX_GRANT },
          reason: { type: "string", minLength: 1, maxLength: 1000 },
        },
        required: ["organizationId", "credits", "reason"],
        additionalProperties: false,
      },
      response: { 200: organizationCreditsSchema, 404: messageSchema },
    },
    handler: async(req, reply) => {
      const result = await grantOrganizationCredits({ actorId: req.user?.id ?? 0, ...req.body, reason: req.body.reason.trim() })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
