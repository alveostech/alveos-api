import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const projectsService = service("projects")

/** Deletes a project of `organizationId`, with its memberships; shared by the route and the MCP tool. */
export const deleteProject = async({ organizationId, projectId }: { organizationId: number, projectId: number }) => {
  // the project must belong to the organization the caller is admin of
  const project = await projectsService.get(projectId)
  if (!project || project.organizationId !== organizationId) {
    return fail(404, `Project ${projectId} not found`)
  }

  // ProjectMembers rows go with it (onDelete: "cascade")
  await projectsService.delete(projectId)
  return ok({ id: projectId })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/delete",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["projects"],
      operationId: "deleteProject",
      summary: "Delete a project of an organization",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetOrganizationId: { type: "number" } },
            required: ["targetOrganizationId"],
          },
          projectId: { type: "number" },
        },
        required: ["handler", "projectId"],
      },
      response: {
        200: {
          type: "object",
          properties: { id: { type: "number" } },
          required: ["id"],
          additionalProperties: false,
        },
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await deleteProject({ organizationId: req.body.handler.targetOrganizationId, projectId: req.body.projectId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
