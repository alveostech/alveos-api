import { departmentSchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const departmentsService = service("departments")

/**
 * Archives a department of `organizationId`: it leaves the listings and its issues become read-only, until
 * an org admin restores or deletes it. Archiving it again changes nothing. Shared by the route and the MCP tool.
 */
export const archiveDepartment = async({ organizationId, departmentId, actorId }: { organizationId: number, departmentId: number, actorId: number }) => {
  const department = await departmentsService.get(departmentId)
  if (!department || department.organizationId !== organizationId) {
    return fail(404, `Department ${departmentId} not found`)
  }
  if (!department.archivedAt) {
    await departmentsService.update(departmentId, { archivedAt: new Date(), archivedById: actorId })
  }
  return ok(await departmentsService.getOrFail(departmentId))
}

export const archiveHandlerSchema = {
  type: "object",
  properties: { targetOrganizationId: { type: "number" } },
  required: ["targetOrganizationId"],
} as const

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/archive",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["departments"],
      operationId: "archiveDepartment",
      summary: "Archive a department: hidden from listings, its issues read-only, until restored or deleted",
      body: {
        type: "object",
        properties: { handler: archiveHandlerSchema, departmentId: { type: "number" } },
        required: ["handler", "departmentId"],
      },
      response: { 200: departmentSchema, 404: messageSchema },
    },
    handler: async(req, reply) => {
      const result = await archiveDepartment({ organizationId: req.body.handler.targetOrganizationId, departmentId: req.body.departmentId, actorId: req.user?.id ?? 0 })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
