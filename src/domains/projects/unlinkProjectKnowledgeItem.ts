import { projectHandlerSchema } from "./projects"
import { listProjectKnowledge, projectKnowledgeSchema } from "./knowledge"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const projectKnowledgeItemsService = service("projectKnowledgeItems")

/** Unlinks a knowledge item from a project (the item itself stays). Resolves to the project's knowledge. */
export const unlinkProjectKnowledgeItem = async({ projectId, itemId, userId }: { projectId: number, itemId: number, userId: number }) => {
  const links = await projectKnowledgeItemsService.list({ where: { projectId, itemId }, columns: { id: true } })
  await projectKnowledgeItemsService.delete(links.map(({ id }) => id))
  return listProjectKnowledge({ projectId, userId })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/knowledge/unlink",
    config: { security: requireRole(USER_ROLE.PROJECT_ADMIN) },
    schema: {
      tags: ["projects"],
      operationId: "unlinkProjectKnowledgeItem",
      summary: "Unlink a knowledge item from a project; the item itself stays where it is",
      body: {
        type: "object",
        properties: {
          handler: projectHandlerSchema,
          itemId: { type: "number" },
        },
        required: ["handler", "itemId"],
      },
      response: {
        200: projectKnowledgeSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await unlinkProjectKnowledgeItem({ projectId: req.body.handler.targetProjectId, itemId: req.body.itemId, userId: req.user?.id ?? 0 })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
