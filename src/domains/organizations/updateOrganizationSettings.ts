import { organizationSchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const organizationsService = service("organizations")

// days after which what's archived is deleted; null: never (the default)
const RETENTION_DAYS_SCHEMA = { type: ["integer", "null"], minimum: 1, maximum: 3650 } as const

type OrganizationSettings = {
  /** After how many days archived projects are deleted; `null` never. */
  archivedProjectsRetentionDays?: number | null
  /** After how many days archived departments are deleted; `null` never. */
  archivedDepartmentsRetentionDays?: number | null
}

/** Changes an organization's settings (only the ones given); shared by the route and the MCP tool. */
export const updateOrganizationSettings = async({ organizationId, archivedProjectsRetentionDays, archivedDepartmentsRetentionDays }: { organizationId: number } & OrganizationSettings) => {
  const organization = await organizationsService.get(organizationId)
  if (!organization) {
    return fail(404, `Organization ${organizationId} not found`)
  }
  const changes: OrganizationSettings = {
    ...archivedProjectsRetentionDays !== undefined && { archivedProjectsRetentionDays },
    ...archivedDepartmentsRetentionDays !== undefined && { archivedDepartmentsRetentionDays },
  }
  if (Object.keys(changes).length > 0) {
    await organizationsService.update(organizationId, changes)
  }
  return ok(await organizationsService.getOrFail(organizationId))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/settings/update",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["organizations"],
      operationId: "updateOrganizationSettings",
      summary: "Change an organization's settings, e.g. after how many days archived projects and departments are deleted",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetOrganizationId: { type: "number" } },
            required: ["targetOrganizationId"],
          },
          archivedProjectsRetentionDays: RETENTION_DAYS_SCHEMA,
          archivedDepartmentsRetentionDays: RETENTION_DAYS_SCHEMA,
        },
        required: ["handler"],
        additionalProperties: false,
      },
      response: { 200: organizationSchema, 404: messageSchema },
    },
    handler: async(req, reply) => {
      const { handler, ...settings } = req.body
      const result = await updateOrganizationSettings({ organizationId: handler.targetOrganizationId, ...settings })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
