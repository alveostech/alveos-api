import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { STAFF_AUDIT_ACTION } from "$types/staff"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import { transaction } from "$utils/drizzle"
import { forgetOrganizationSuspension } from "$utils/organizationSuspension"
import service from "$utils/service"
import { recordStaffAction } from "$utils/staffAudit"

const organizationsService = service("organizations")

const MAX_REASON_LENGTH = 1000

/**
 * Blocks an organization: its members can still sign in and read, but every write, MCP write tool and AI
 * call is refused, and its background work waits. The reason is for the staff only.
 */
export const staffBlockOrganization = async({ actorId, organizationId, reason }: { actorId: number, organizationId: number, reason: string }) => {
  const organization = await organizationsService.get(organizationId)
  if (!organization) {
    return fail(404, `Organization ${organizationId} not found`)
  }
  if (organization.blockedAt) {
    return fail(409, "This organization is already blocked")
  }

  await transaction(async() => {
    await organizationsService.update(organizationId, { blockedAt: new Date(), blockedReason: reason, blockedById: actorId })
    await recordStaffAction({
      actorId,
      action: STAFF_AUDIT_ACTION.ORGANIZATION_BLOCKED,
      targetOrganizationId: organizationId,
      details: { name: organization.name, reason },
    })
  })
  forgetOrganizationSuspension(organizationId)
  return ok({ organizationId })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/organizations/block",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "staffBlockOrganization",
      summary: "Block an organization: read-only for its members, no AI, background work on hold",
      body: {
        type: "object",
        properties: { organizationId: { type: "number" }, reason: { type: "string", minLength: 1, maxLength: MAX_REASON_LENGTH } },
        required: ["organizationId", "reason"],
        additionalProperties: false,
      },
      response: { 200: {
        type: "object",
        properties: { organizationId: { type: "number" } },
        required: ["organizationId"],
        additionalProperties: false,
      }, 404: messageSchema, 409: messageSchema },
    },
    handler: async(req, reply) => {
      const result = await staffBlockOrganization({ actorId: req.user?.id ?? 0, organizationId: req.body.organizationId, reason: req.body.reason.trim() })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
