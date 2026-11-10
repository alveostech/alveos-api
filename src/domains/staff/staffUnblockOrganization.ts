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

/** Unblocks an organization: writes and AI work again, and its waiting background work resumes. */
export const staffUnblockOrganization = async({ actorId, organizationId }: { actorId: number, organizationId: number }) => {
  const organization = await organizationsService.get(organizationId)
  if (!organization) {
    return fail(404, `Organization ${organizationId} not found`)
  }
  if (!organization.blockedAt) {
    return fail(409, "This organization isn't blocked")
  }

  await transaction(async() => {
    await organizationsService.update(organizationId, { blockedAt: null, blockedReason: null, blockedById: null })
    await recordStaffAction({
      actorId,
      action: STAFF_AUDIT_ACTION.ORGANIZATION_UNBLOCKED,
      targetOrganizationId: organizationId,
      details: { name: organization.name, reason: organization.blockedReason },
    })
  })
  forgetOrganizationSuspension(organizationId)
  return ok({ organizationId })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/organizations/unblock",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "staffUnblockOrganization",
      summary: "Unblock an organization: writes, AI and background work resume",
      body: {
        type: "object",
        properties: { organizationId: { type: "number" } },
        required: ["organizationId"],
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
      const result = await staffUnblockOrganization({ actorId: req.user?.id ?? 0, organizationId: req.body.organizationId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
