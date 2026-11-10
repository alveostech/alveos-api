import { AI_PROMPT_VERSION_SCHEMA, AI_PROMPT_WARNING_SCHEMA, promptScopeProperties, promptVersionView, promptWarnings } from "./aiPrompts"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import type { AI_PROMPT_KEY } from "$types/aiPrompts"
import { USER_ROLE } from "$types/roles"
import { STAFF_AUDIT_ACTION } from "$types/staff"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import { transaction } from "$utils/drizzle"
import service from "$utils/service"
import { recordStaffAction } from "$utils/staffAudit"

const aiPromptVersionsService = service("aiPromptVersions")
const organizationsService = service("organizations")
const usersService = service("users")

// far above any prompt: keeps a paste of the wrong thing out
const MAX_CONTENT_LENGTH = 50_000

type SaveAiPromptDraftInput = {
  actorId: number
  promptKey: AI_PROMPT_KEY
  organizationId?: number
  content: string
  basedOnVersionId?: number | null
}

/**
 * Saves a new version of a prompt as a draft: nothing changes until it's previewed and activated. Its
 * warnings come back with it, they don't stop the save. `basedOnVersionId` is a version of the same prompt,
 * of this scope or the global one; none: written from the code's default.
 */
export const saveAiPromptDraft = async({ actorId, promptKey, organizationId, content, basedOnVersionId = null }: SaveAiPromptDraftInput) => {
  if (organizationId !== undefined && !await organizationsService.get(organizationId)) {
    return fail(404, `Organization ${organizationId} not found`)
  }
  if (basedOnVersionId !== null) {
    const base = await aiPromptVersionsService.get(basedOnVersionId)
    if (!base || base.promptKey !== promptKey || (base.organizationId !== null && base.organizationId !== organizationId)) {
      return fail(400, `Version ${basedOnVersionId} isn't a version of this prompt`)
    }
  }

  const version = await transaction(async() => {
    const inserted = await aiPromptVersionsService.insert({ promptKey, organizationId: organizationId ?? null, content, authorId: actorId, basedOnVersionId })
    await recordStaffAction({
      actorId,
      action: STAFF_AUDIT_ACTION.AI_PROMPT_DRAFT_SAVED,
      targetOrganizationId: organizationId,
      details: { promptKey, versionId: inserted.id },
    })
    return inserted
  })

  const author = await usersService.get(actorId)
  return ok({
    version: promptVersionView({ ...version, author: author ? { id: author.id, name: author.name } : null }),
    warnings: promptWarnings(promptKey, content),
  })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/ai-prompts/save-draft",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "saveAiPromptDraft",
      summary: "Save a new version of a system prompt, as a draft",
      description: "Nothing changes until it's previewed and activated. The warnings don't stop the save.",
      body: {
        type: "object",
        properties: {
          ...promptScopeProperties,
          content: { type: "string", minLength: 1, maxLength: MAX_CONTENT_LENGTH },
          basedOnVersionId: { type: ["number", "null"] },
        },
        required: ["promptKey", "content"],
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            version: AI_PROMPT_VERSION_SCHEMA,
            warnings: { type: "array", items: AI_PROMPT_WARNING_SCHEMA },
          },
          required: ["version", "warnings"],
          additionalProperties: false,
        },
        400: messageSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await saveAiPromptDraft({ actorId: req.user?.id ?? 0, ...req.body })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
