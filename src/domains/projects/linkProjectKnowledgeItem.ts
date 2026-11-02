import { projectHandlerSchema } from "./projects"
import { listProjectKnowledge, projectKnowledgeSchema, projectReadableKnowledge } from "./knowledge"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fail } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const projectKnowledgeItemsService = service("projectKnowledgeItems")
const knowledgeItemsService = service("knowledgeItems")

/**
 * Links a knowledge item to a project: a published item of its organization that the user can read
 * (nobody links what they can't see). Linking twice is harmless. Resolves to the project's knowledge.
 */
export const linkProjectKnowledgeItem = async({ projectId, itemId, userId }: { projectId: number, itemId: number, userId: number }) => {
  const readable = await projectReadableKnowledge(projectId, userId)
  if (!readable) {
    return fail(404, `Project ${projectId} not found`)
  }
  const [item] = await knowledgeItemsService.list({ where: { id: itemId, ...readable.where }, columns: { id: true }, limit: 1 })
  if (!item) {
    return fail(404, `Knowledge item ${itemId} not found`)
  }
  const [existing] = await projectKnowledgeItemsService.list({ where: { projectId, itemId }, limit: 1 })
  if (!existing) {
    await projectKnowledgeItemsService.insert({ projectId, itemId, linkedById: userId })
  }
  return listProjectKnowledge({ projectId, userId })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/knowledge/link",
    config: { security: requireRole(USER_ROLE.PROJECT_ADMIN) },
    schema: {
      tags: ["projects"],
      operationId: "linkProjectKnowledgeItem",
      summary: "Link a knowledge item the user can read to a project; it doesn't change who can read it",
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
      const result = await linkProjectKnowledgeItem({ projectId: req.body.handler.targetProjectId, itemId: req.body.itemId, userId: req.user?.id ?? 0 })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
