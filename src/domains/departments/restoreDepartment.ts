import { archiveHandlerSchema } from "./archiveDepartment"
import { departmentSchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const departmentsService = service("departments")

/** Brings an archived department of `organizationId` back: listed again, its issues editable. Shared by the route and the MCP tool. */
export const restoreDepartment = async({ organizationId, departmentId }: { organizationId: number, departmentId: number }) => {
  const department = await departmentsService.get(departmentId)
  if (!department || department.organizationId !== organizationId) {
    return fail(404, `Department ${departmentId} not found`)
  }
  if (department.archivedAt) {
    await departmentsService.update(departmentId, { archivedAt: null, archivedById: null })
  }
  return ok(await departmentsService.getOrFail(departmentId))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/restore",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["departments"],
      operationId: "restoreDepartment",
      summary: "Restore an archived department: listed again, its issues editable",
      body: {
        type: "object",
        properties: { handler: archiveHandlerSchema, departmentId: { type: "number" } },
        required: ["handler", "departmentId"],
      },
      response: { 200: departmentSchema, 404: messageSchema },
    },
    handler: async(req, reply) => {
      const result = await restoreDepartment({ organizationId: req.body.handler.targetOrganizationId, departmentId: req.body.departmentId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
