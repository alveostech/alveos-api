import { findDraft } from "./drafts"
import { creationDraftFilesBucket } from "./files"
import { messageSchema } from "$domains/issueStatuses/statuses"
import type { UserSchema } from "$schemas/UsersTable"
import { JsonSchemaFastifyInstance } from "$types"
import { requireAuth } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const creationDraftsService = service("creationDrafts")
const creationDraftFilesService = service("creationDraftFiles")

/**
 * Deletes an OPEN draft with its files (their rows and transcriptions go with it); the stored objects
 * are deleted after, and one left behind is only logged. Also used by the stale drafts job.
 */
export const deleteDraft = async(draftId: number) => {
  const files = await creationDraftFilesService.list({ where: { draftId }, columns: { s3Key: true } })
  await creationDraftsService.delete(draftId)
  for (const { s3Key } of files) {
    await creationDraftFilesBucket.bucket.deleteObject(s3Key).catch((error: unknown) => {
      console.error(`Draft file ${s3Key} not deleted`, error)
    })
  }
}

export const discardCreationDraft = async(user: UserSchema | null, draftId: number) => {
  const found = await findDraft(user, draftId)
  if (found.error) {
    return fail(found.error.status, found.error.message)
  }
  await deleteDraft(draftId)
  return ok(null)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/discard",
    // the person's own draft only: checked by findDraft
    config: { security: requireAuth() },
    schema: {
      tags: ["creationDrafts"],
      operationId: "discardCreationDraft",
      summary: "Throw away a draft not yet confirmed, with its files",
      body: {
        type: "object",
        properties: { draftId: { type: "number" } },
        required: ["draftId"],
        additionalProperties: false,
      },
      response: {
        200: { type: "object", properties: {}, additionalProperties: false },
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await discardCreationDraft(req.user, req.body.draftId)
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send({})
    },
  })
}
