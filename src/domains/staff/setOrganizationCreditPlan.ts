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

// far above any plan: keeps a typo from meaning "no limit" by overflow
const MAX_CREDITS = 100_000_000

type CreditPlan = { monthlyCredits: number | null, overageEnabled: boolean, overageCapCredits: number | null }

/**
 * Sets an organization's monthly AI credits (null: no limit) and what happens past them and the month's
 * top-ups: stop, or overage up to a cap (null: no cap). Applies to this month at once.
 */
export const setOrganizationCreditPlan = async({ actorId, organizationId, ...after }: CreditPlan & { actorId: number, organizationId: number }) => {
  const organization = await organizationsService.get(organizationId)
  if (!organization) {
    return fail(404, `Organization ${organizationId} not found`)
  }
  const before: CreditPlan = {
    monthlyCredits: organization.monthlyCredits,
    overageEnabled: organization.overageEnabled,
    overageCapCredits: organization.overageCapCredits,
  }
  // a cap means nothing without overage
  const plan = { ...after, overageCapCredits: after.overageEnabled ? after.overageCapCredits : null }

  await transaction(async() => {
    await organizationsService.update(organizationId, plan)
    await recordStaffAction({ actorId, action: STAFF_AUDIT_ACTION.CREDIT_PLAN_SET, targetOrganizationId: organizationId, details: { before, after: plan } })
  })
  forgetOrganizationCredits(organizationId)
  const credits = await getOrganizationCredits(organizationId)
  return credits ? ok(credits) : fail(404, `Organization ${organizationId} not found`)
}

const creditsSchema = { type: ["integer", "null"], minimum: 0, maximum: MAX_CREDITS } as const

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/credits/plan",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "setOrganizationCreditPlan",
      summary: "Set an organization's monthly AI credits and overage",
      body: {
        type: "object",
        properties: {
          organizationId: { type: "number" },
          // null: no limit
          monthlyCredits: creditsSchema,
          overageEnabled: { type: "boolean" },
          // with overage on; null: no cap
          overageCapCredits: creditsSchema,
        },
        required: ["organizationId", "monthlyCredits", "overageEnabled", "overageCapCredits"],
        additionalProperties: false,
      },
      response: { 200: organizationCreditsSchema, 404: messageSchema },
    },
    handler: async(req, reply) => {
      const result = await setOrganizationCreditPlan({ actorId: req.user?.id ?? 0, ...req.body })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
