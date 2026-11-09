import { findDraft } from "./drafts"
import { CREATION_DRAFT_FILE_COLUMNS, creationDraftFilesBucket } from "./files"
import { creationDraftFileSchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { createTranscription, queueTranscription } from "$jobs/transcriptions"
import type { UserSchema } from "$schemas/UsersTable"
import { JsonSchemaFastifyInstance } from "$types"
import { ASSISTANT_FILE_STATUS } from "$types/assistant"
import { TRANSCRIPTION_SOURCE } from "$types/transcriptions"
import { fail, ok } from "$utils/actionResult"
import { requireAuth } from "$utils/auth/securityHook"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"
import { isRecording } from "$utils/transcription"

const creationDraftFilesService = service("creationDraftFiles")

/**
 * Marks a draft's file READY once it's in storage; a recording is TRANSCRIBING instead, until its
 * transcription is over (usage counted on the draft's organization, or on the draft until there's one). Confirming twice is harmless.
 */
export const confirmCreationDraftFileUpload = async({ user, draftId, fileId }: { user: UserSchema | null, draftId: number, fileId: number }) => {
  const found = await findDraft(user, draftId)
  if (found.error) {
    return fail(found.error.status, found.error.message)
  }
  const [file] = await creationDraftFilesService.list({ where: { id: fileId, draftId }, limit: 1 })
  if (!file) {
    return fail(404, `File ${fileId} not found`)
  }

  if (file.status === ASSISTANT_FILE_STATUS.PENDING) {
    const { exists, size } = await creationDraftFilesBucket.bucket.headObject(file.s3Key)
    if (!exists || size !== file.size) {
      return fail(409, "The file has not been uploaded")
    }
    if (!isRecording(file)) {
      await creationDraftFilesService.update(fileId, { status: ASSISTANT_FILE_STATUS.READY })
    } else {
      const transcription = await transaction(async() => {
        const created = await createTranscription({
          organizationId: found.data.organizationId,
          creationDraftId: draftId,
          uploaderId: found.data.creatorId,
          source: TRANSCRIPTION_SOURCE.CREATION_DRAFT_FILE,
          s3Key: file.s3Key,
          mimeType: file.mimeType,
          durationSeconds: file.durationSeconds ?? 0,
        })
        await creationDraftFilesService.update(fileId, { status: ASSISTANT_FILE_STATUS.TRANSCRIBING, transcriptionId: created.id })
        return created
      })
      await queueTranscription(transcription.id)
    }
  }

  return ok(await creationDraftFilesService.getOrFail(fileId, { columns: CREATION_DRAFT_FILE_COLUMNS }))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/files/confirm-upload",
    // the person's own draft only: checked by findDraft
    config: { security: requireAuth() },
    schema: {
      tags: ["creationDrafts"],
      operationId: "confirmCreationDraftFileUpload",
      summary: "Mark a draft's file as ready once it has been uploaded (a recording: as being transcribed)",
      body: {
        type: "object",
        properties: { draftId: { type: "number" }, fileId: { type: "number" } },
        required: ["draftId", "fileId"],
        additionalProperties: false,
      },
      response: { 200: creationDraftFileSchema, 404: messageSchema, 409: messageSchema },
    },
    handler: async(req, reply) => {
      const result = await confirmCreationDraftFileUpload({ user: req.user, ...req.body })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
