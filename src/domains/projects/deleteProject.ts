import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { PROJECT_STATUS } from "$types/projects"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"
import { deleteProjects } from "./projects"

const projectsService = service("projects")

/**
 * Deletes an archived project of `organizationId` for good, with its memberships and knowledge; its issues stay,
 * out of any project. Only once archived. Shared by the route and the MCP tool.
 */
export const deleteProject = async({ organizationId, projectId }: { organizationId: number, projectId: number }) => {
  // the project must belong to the organization the caller is admin of
  const project = await projectsService.get(projectId)
  if (!project || project.organizationId !== organizationId) {
    return fail(404, `Project ${projectId} not found`)
  }
  if (project.status !== PROJECT_STATUS.ARCHIVED) {
    return fail(409, "Archive the project before deleting it")
  }

  await deleteProjects([projectId])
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
      summary: "Delete an archived project of an organization for good (its issues stay, out of any project)",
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
        // not archived yet
        409: messageSchema,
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
