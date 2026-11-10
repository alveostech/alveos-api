import { promptScopeProperties } from "./aiPrompts"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import type { AI_PROMPT_KEY } from "$types/aiPrompts"
import { USER_ROLE } from "$types/roles"
import { STAFF_AUDIT_ACTION } from "$types/staff"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import { transaction } from "$utils/drizzle"
import { clearPromptCache } from "$utils/prompts"
import service from "$utils/service"
import { recordStaffAction } from "$utils/staffAudit"

const aiPromptVersionsService = service("aiPromptVersions")

/**
 * Stops using the scope's version of a prompt: an organization's falls back to the global prompt, the global
 * one to the code's. Its versions stay in the history. 409 when none is in use.
 */
export const resetAiPromptToDefault = async({ actorId, promptKey, organizationId }: { actorId: number, promptKey: AI_PROMPT_KEY, organizationId?: number }) => {
  const [current] = await aiPromptVersionsService.list({ where: { promptKey, organizationId: organizationId ?? { isNull: true }, active: true }, limit: 1 })
  if (!current) {
    return fail(409, "No version of this prompt is in use here")
  }

  await transaction(async() => {
    await aiPromptVersionsService.update(current.id, { active: false })
    await recordStaffAction({
      actorId,
      action: STAFF_AUDIT_ACTION.AI_PROMPT_RESET,
      targetOrganizationId: organizationId,
      details: { promptKey, previousVersionId: current.id },
    })
  })
  clearPromptCache()
  return ok({ promptKey })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/ai-prompts/reset",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "resetAiPromptToDefault",
      summary: "Stop using a scope's version of a system prompt",
      description: "An organization's falls back to the global prompt, the global one to the code's default.",
      body: {
        type: "object",
        properties: promptScopeProperties,
        required: ["promptKey"],
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: { promptKey: promptScopeProperties.promptKey },
          required: ["promptKey"],
          additionalProperties: false,
        },
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await resetAiPromptToDefault({ actorId: req.user?.id ?? 0, ...req.body })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
