import { AI_PROMPT_VERSION_SCHEMA, promptVersionView } from "./aiPrompts"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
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
 * Makes a version the one in use for its prompt and scope, in place of the one before. Refused for a version
 * never previewed: what goes live has been seen working at least once.
 */
export const activateAiPromptVersion = async({ actorId, versionId }: { actorId: number, versionId: number }) => {
  const version = await aiPromptVersionsService.get(versionId)
  if (!version) {
    return fail(404, `Version ${versionId} not found`)
  }
  if (!version.previewedAt) {
    return fail(409, "Preview this version before making it the one in use")
  }
  if (version.active) {
    return fail(409, "This version is already the one in use")
  }

  const activated = await transaction(async() => {
    const scope = { promptKey: version.promptKey, organizationId: version.organizationId ?? { isNull: true as const }, active: true }
    const [previous] = await aiPromptVersionsService.list({ where: scope, limit: 1 })
    if (previous) {
      await aiPromptVersionsService.update(previous.id, { active: false })
    }
    await aiPromptVersionsService.update(versionId, { active: true, activatedAt: new Date() })
    await recordStaffAction({
      actorId,
      action: STAFF_AUDIT_ACTION.AI_PROMPT_ACTIVATED,
      targetOrganizationId: version.organizationId ?? undefined,
      details: { promptKey: version.promptKey, versionId, previousVersionId: previous?.id ?? null },
    })
    return aiPromptVersionsService.getOrFail(versionId)
  })

  // after the commit: the next call reads it
  clearPromptCache()
  return ok(promptVersionView(activated))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/ai-prompts/activate",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "activateAiPromptVersion",
      summary: "Make a previewed version of a system prompt the one in use",
      body: {
        type: "object",
        properties: { versionId: { type: "number" } },
        required: ["versionId"],
        additionalProperties: false,
      },
      response: { 200: AI_PROMPT_VERSION_SCHEMA, 404: messageSchema, 409: messageSchema },
    },
    handler: async(req, reply) => {
      const result = await activateAiPromptVersion({ actorId: req.user?.id ?? 0, versionId: req.body.versionId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
