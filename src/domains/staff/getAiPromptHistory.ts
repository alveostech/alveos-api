import { AI_PROMPT_VERSION_SCHEMA, promptScopeProperties, promptVersionView } from "./aiPrompts"
import { JsonSchemaFastifyInstance } from "$types"
import type { AI_PROMPT_KEY } from "$types/aiPrompts"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const aiPromptVersionsService = service("aiPromptVersions")

// a history long enough to go back to any recent version
const MAX_VERSIONS = 100

/** Every version of a prompt in a scope (no organization: the global one), newest first, drafts included. */
export const getAiPromptHistory = async({ promptKey, organizationId }: { promptKey: AI_PROMPT_KEY, organizationId?: number }) => {
  const versions = await aiPromptVersionsService.list({
    where: { promptKey, organizationId: organizationId ?? { isNull: true } },
    with: { author: { columns: { id: true, name: true } } },
    limit: MAX_VERSIONS,
  })
  return versions.map(promptVersionView)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/ai-prompts/history",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "getAiPromptHistory",
      summary: "Get a system prompt's versions in a scope, newest first",
      body: {
        type: "object",
        properties: promptScopeProperties,
        required: ["promptKey"],
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: { items: { type: "array", items: AI_PROMPT_VERSION_SCHEMA } },
          required: ["items"],
          additionalProperties: false,
        },
      },
    },
    handler: async(req, reply) => reply.send({ items: await getAiPromptHistory(req.body) }),
  })
}
