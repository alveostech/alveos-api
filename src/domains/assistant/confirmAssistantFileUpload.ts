import { assistantFileSchema } from "./schema"
import { ASSISTANT_FILE_COLUMNS, assistantFilesBucket } from "./files"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { createTranscription, queueTranscription } from "$jobs/transcriptions"
import { JsonSchemaFastifyInstance } from "$types"
import { ASSISTANT_FILE_STATUS } from "$types/assistant"
import { TRANSCRIPTION_SOURCE } from "$types/transcriptions"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"
import { isRecording } from "$utils/transcription"

const assistantFilesService = service("assistantFiles")

/**
 * Marks the uploader's file as ready once it's in storage, so a question can carry it; a recording is
 * TRANSCRIBING instead, until its transcription is over. Confirming twice is harmless.
 */
export const confirmAssistantFileUpload = async({ uploaderId, organizationId, fileId }: {
  uploaderId: number
  organizationId: number
  fileId: number
}) => {
  const [file] = await assistantFilesService.list({
    where: { id: fileId, uploaderId, organizationId },
    limit: 1,
  })
  if (!file) {
    return fail(404, `File ${fileId} not found`)
  }

  if (file.status === ASSISTANT_FILE_STATUS.PENDING) {
    const { exists, size } = await assistantFilesBucket.bucket.headObject(file.s3Key)
    if (!exists || size !== file.size) {
      return fail(409, "The file has not been uploaded")
    }
    if (!isRecording(file)) {
      await assistantFilesService.update(fileId, { status: ASSISTANT_FILE_STATUS.READY })
    } else {
      // linked before it's queued, so the job always finds its file
      const transcription = await transaction(async() => {
        const created = await createTranscription({
          organizationId,
          uploaderId,
          source: TRANSCRIPTION_SOURCE.ASSISTANT_FILE,
          s3Key: file.s3Key,
          mimeType: file.mimeType,
          durationSeconds: file.durationSeconds ?? 0,
        })
        await assistantFilesService.update(fileId, { status: ASSISTANT_FILE_STATUS.TRANSCRIBING, transcriptionId: created.id })
        return created
      })
      await queueTranscription(transcription.id)
    }
  }

  return ok(await assistantFilesService.getOrFail(fileId, { columns: ASSISTANT_FILE_COLUMNS }))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/files/confirm-upload",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["assistant"],
      operationId: "confirmAssistantFileUpload",
      summary: "Mark a file for the assistant as ready once it has been uploaded (a recording: as being transcribed)",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetOrganizationId: { type: "number" } },
            required: ["targetOrganizationId"],
          },
          fileId: { type: "number" },
        },
        required: ["handler", "fileId"],
      },
      response: {
        200: assistantFileSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await confirmAssistantFileUpload({ uploaderId: req.user?.id ?? 0, organizationId: req.body.handler.targetOrganizationId, fileId: req.body.fileId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
