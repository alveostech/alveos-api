import { type AiPromptPreviewInput, type AiPromptPreviewOutput, previewRun } from "./aiPromptPreviews"
import { AI_PROMPTS } from "./aiPrompts"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import { LOCALES } from "$utils/i18n"
import { LlmUnavailableError, OrganizationSuspendedError } from "$utils/llm"
import { promptFor, withPromptPreview } from "$utils/prompts"
import service from "$utils/service"

const aiPromptVersionsService = service("aiPromptVersions")

type PreviewAiPromptInput = {
  actorId: number
  versionId: number
  target: AiPromptPreviewInput
  /** Also run the prompt in use today on the same data, to compare. */
  compare?: boolean
}

/**
 * Runs a version of a prompt the way the production code would, on real data the staff picks, with nothing
 * saved (no reply, article, proposal or action) and the usage the staff's (PROMPT_PREVIEW). Marks the version
 * previewed, which it must be before it's activated. An organization's version runs on that organization's data.
 */
export const previewAiPrompt = async({ actorId, versionId, target, compare = false }: PreviewAiPromptInput) => {
  const version = await aiPromptVersionsService.get(versionId)
  if (!version) {
    return fail(404, `Version ${versionId} not found`)
  }
  const prepared = await previewRun(version.promptKey, target)
  if (prepared.error) {
    return prepared
  }
  const { organizationId, run } = prepared.data
  if (version.organizationId !== null && organizationId !== version.organizationId) {
    return fail(400, "An organization's version is previewed on that organization's data")
  }

  const runWith = (content: string) => withPromptPreview({ promptKey: version.promptKey, content, actorId, toolCalls: [] }, run)

  const draft = await runWith(version.content)
  if (draft.error) {
    return draft
  }
  // what the same data gets today: read outside the preview, so it's the version in use (or the default)
  let current: AiPromptPreviewOutput | null = null
  if (compare) {
    const result = await runWith(await promptFor(version.promptKey, organizationId, AI_PROMPTS[version.promptKey].defaultContent))
    current = result.data ?? null
  }

  await aiPromptVersionsService.update(versionId, { previewedAt: new Date() })
  return ok({ draft: draft.data, current })
}

const OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    format: { type: "string", enum: ["markdown", "json"] },
    text: { type: "string" },
    // what the model's writing tools were called with (nothing was written), and the reading tools it used (input null)
    toolCalls: {
      type: "array",
      items: {
        type: "object",
        properties: { name: { type: "string" }, input: {} },
        required: ["name", "input"],
      },
    },
  },
  required: ["format", "text", "toolCalls"],
  additionalProperties: false,
} as const

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/ai-prompts/preview",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "previewAiPrompt",
      summary: "Try a version of a system prompt on real data, nothing saved",
      description: "Marks the version previewed: it can then be activated. `target` holds what the prompt's preview runs on (see listAiPrompts' `preview`).",
      body: {
        type: "object",
        properties: {
          versionId: { type: "number" },
          target: {
            type: "object",
            properties: {
              organizationId: { type: "number" },
              userId: { type: "number" },
              question: { type: "string", maxLength: 4000 },
              departmentId: { type: "number" },
              issueId: { type: "number" },
              sourceId: { type: "number" },
              transcriptionId: { type: "number" },
              itemId: { type: "number" },
              draftId: { type: "number" },
              message: { type: "string", maxLength: 4000 },
              locale: { type: "string", enum: [...LOCALES] },
              typeId: { type: "number" },
            },
            additionalProperties: false,
          },
          compare: { type: "boolean" },
        },
        required: ["versionId", "target"],
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            draft: OUTPUT_SCHEMA,
            // with `compare`: the prompt in use today, on the same data; null when it didn't answer
            current: { anyOf: [OUTPUT_SCHEMA, { type: "null" }] },
          },
          required: ["draft", "current"],
          additionalProperties: false,
        },
        400: messageSchema,
        403: messageSchema,
        404: messageSchema,
        409: messageSchema,
        503: messageSchema,
      },
    },
    handler: async(req, reply) => {
      let result: Awaited<ReturnType<typeof previewAiPrompt>>
      try {
        result = await previewAiPrompt({ actorId: req.user?.id ?? 0, ...req.body })
      } catch (error) {
        if (error instanceof LlmUnavailableError) {
          const message = error instanceof OrganizationSuspendedError ? "The organization is suspended: it spends no AI" : "The language model didn't answer"
          return reply.status(503).send({ message })
        }
        throw error
      }
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
