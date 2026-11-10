import { findDraft } from "./drafts"
import { analyzeIssueDraftFile } from "./issueDrafts"
import { issueProposalSchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import type { UserSchema } from "$schemas/UsersTable"
import { JsonSchemaFastifyInstance } from "$types"
import { fail } from "$utils/actionResult"
import { requireAuth } from "$utils/auth/securityHook"
import { LlmUnavailableError, creditsExhaustedSchema, llmRefusal } from "$utils/llm"

/** The fields of an issue of `typeId` as the language model reads them in the person's issue draft's file. */
export const analyzeIssueDraft = async({ user, draftId, typeId }: { user: UserSchema | null, draftId: number, typeId: number }) => {
  const found = await findDraft(user, draftId)
  if (found.error) {
    return fail(found.error.status, found.error.message)
  }
  return analyzeIssueDraftFile({ draft: found.data, typeId })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/issues/analyze",
    // the person's own draft, in a department where they can create issues: checked by findDraft
    config: { security: requireAuth() },
    schema: {
      tags: ["creationDrafts"],
      operationId: "analyzeIssueDraft",
      summary: "Read an issue draft's file with the language model: the fields it proposes for an issue of the type",
      description: "Answers 409 while the file is uploading or a recording is being transcribed: poll `getCreationDraft` until "
        + "the file is READY, then call it again. Values the department or the type can't take are left out. "
        + "Calling it again (e.g. for another type) replaces the proposal.",
      body: {
        type: "object",
        properties: { draftId: { type: "number" }, typeId: { type: "number" } },
        required: ["draftId", "typeId"],
        additionalProperties: false,
      },
      response: {
        200: issueProposalSchema,
        400: messageSchema,
        404: messageSchema,
        409: messageSchema,
        402: creditsExhaustedSchema,
        503: messageSchema,
      },
    },
    handler: async(req, reply) => {
      let result: Awaited<ReturnType<typeof analyzeIssueDraft>>
      try {
        result = await analyzeIssueDraft({ user: req.user, ...req.body })
      } catch (error) {
        if (error instanceof LlmUnavailableError) {
          const { status, body } = llmRefusal(error, "The language model didn't answer: try again")
          return reply.status(status).send(body)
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
