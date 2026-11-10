import { AI_PROMPTS, AI_PROMPT_PREVIEW_TARGET, AI_PROMPT_VERSION_SCHEMA, promptVersionView } from "./aiPrompts"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { AI_PROMPT_KEY } from "$types/aiPrompts"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const aiPromptVersionsService = service("aiPromptVersions")
const organizationsService = service("organizations")

/** Which prompt an organization (or, without one, the platform) gets: its own version, the global one, or the code's. */
export enum AI_PROMPT_SOURCE {
  ORGANIZATION = "ORGANIZATION",
  GLOBAL = "GLOBAL",
  DEFAULT = "DEFAULT",
}

/**
 * Every system prompt: the code's default, the global version in use and, for `organizationId`, the
 * organization's own, with which of them it gets. An organization's version written from a global one that
 * isn't the one in use any more is flagged: the global prompt changed since.
 */
export const listAiPrompts = async({ organizationId }: { organizationId?: number }) => {
  if (organizationId !== undefined && !await organizationsService.get(organizationId)) {
    return fail(404, `Organization ${organizationId} not found`)
  }

  const active = await aiPromptVersionsService.list({
    where: { active: true, OR: [{ organizationId: { isNull: true } }, ...organizationId === undefined ? [] : [{ organizationId }]] },
    with: { author: { columns: { id: true, name: true } } },
  })

  const items = Object.values(AI_PROMPT_KEY).map(promptKey => {
    const definition = AI_PROMPTS[promptKey]
    const global = active.find(version => version.promptKey === promptKey && version.organizationId === null) ?? null
    const own = organizationId === undefined ? null : active.find(version => version.promptKey === promptKey && version.organizationId === organizationId) ?? null
    return {
      promptKey,
      defaultContent: definition.defaultContent,
      placeholders: definition.placeholders,
      json: definition.json,
      preview: definition.preview,
      global: global && promptVersionView(global),
      organization: own && promptVersionView(own),
      source: own ? AI_PROMPT_SOURCE.ORGANIZATION : global ? AI_PROMPT_SOURCE.GLOBAL : AI_PROMPT_SOURCE.DEFAULT,
      // written from a global version (or the default) that's no longer what the global prompt is
      globalChanged: own !== null && own.basedOnVersionId !== (global?.id ?? null),
    }
  })
  return ok(items)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/ai-prompts/list",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "listAiPrompts",
      summary: "Get every system prompt: the default, the global version in use and an organization's own",
      body: {
        type: "object",
        properties: { organizationId: { type: "number" } },
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  promptKey: { type: "string", enum: Object.values(AI_PROMPT_KEY) },
                  defaultContent: { type: "string" },
                  // `{{name}}`s the code fills in
                  placeholders: { type: "array", items: { type: "string" } },
                  // the answer is read as JSON, its shape set by the request
                  json: { type: "boolean" },
                  // what a preview runs on
                  preview: { type: "string", enum: Object.values(AI_PROMPT_PREVIEW_TARGET) },
                  global: { anyOf: [AI_PROMPT_VERSION_SCHEMA, { type: "null" }] },
                  // only with `organizationId`
                  organization: { anyOf: [AI_PROMPT_VERSION_SCHEMA, { type: "null" }] },
                  source: { type: "string", enum: Object.values(AI_PROMPT_SOURCE) },
                  globalChanged: { type: "boolean" },
                },
                required: ["promptKey", "defaultContent", "placeholders", "json", "preview", "global", "organization", "source", "globalChanged"],
                additionalProperties: false,
              },
            },
          },
          required: ["items"],
          additionalProperties: false,
        },
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await listAiPrompts(req.body)
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send({ items: result.data })
    },
  })
}
