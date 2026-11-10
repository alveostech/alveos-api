import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { getOrganizationCredits } from "$utils/credits"

const nullableNumber = { type: ["number", "null"] } as const

export const organizationCreditsSchema = {
  type: "object",
  properties: {
    // the first day of this month, UTC: credits are counted from it
    since: { type: "string", format: "date-time" },
    // null: no monthly limit
    monthlyCredits: nullableNumber,
    // top-ups granted this month
    grantedCredits: { type: "number" },
    overageEnabled: { type: "boolean" },
    // null with overage on: no cap
    overageCapCredits: nullableNumber,
    usedCredits: { type: "number" },
    // the allowance plus the month's top-ups; null without an allowance
    includedCredits: nullableNumber,
    // what may be used this month in all, overage included; null: no limit
    limitCredits: nullableNumber,
    remainingCredits: nullableNumber,
    // used past the allowance and top-ups
    overageCredits: { type: "number" },
    // nothing more a person asks of AI goes through this month
    exhausted: { type: "boolean" },
    // calls of a model with no price yet: not counted
    unpricedCalls: { type: "number" },
  },
  required: [
    "since", "monthlyCredits", "grantedCredits", "overageEnabled", "overageCapCredits", "usedCredits",
    "includedCredits", "limitCredits", "remainingCredits", "overageCredits", "exhausted", "unpricedCalls",
  ],
  additionalProperties: false,
} as const

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/credits",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_ADMIN, USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["organizations"],
      operationId: "getOrganizationCredits",
      summary: "An organization's AI credits this month: its plan, what it used and what's left",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetOrganizationId: { type: "number" } },
            required: ["targetOrganizationId"],
          },
        },
        required: ["handler"],
      },
      response: { 200: organizationCreditsSchema, 404: messageSchema },
    },
    handler: async(req, reply) => {
      const credits = await getOrganizationCredits(req.body.handler.targetOrganizationId)
      if (!credits) {
        return reply.status(404).send({ message: "Organization not found" })
      }
      return reply.send(credits)
    },
  })
}
