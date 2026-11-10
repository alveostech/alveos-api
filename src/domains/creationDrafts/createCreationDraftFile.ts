import { randomUUID } from "crypto"
import { findDraft } from "./drafts"
import { CREATION_DRAFT_FILE_COLUMNS, MAX_DRAFT_FILES, MAX_ISSUE_DRAFT_FILES, creationDraftFilesBucket } from "./files"
import { CREATION_DRAFT_KIND } from "$types/creationDrafts"
import { creationDraftFileSchema } from "./schema"
import { ASSISTANT_FILE_MIME_TYPES, ASSISTANT_IMAGE_MIME_TYPES, MAX_ASSISTANT_FILE_SIZE, MAX_ASSISTANT_IMAGE_SIZE } from "$domains/assistant/files"
import { messageSchema } from "$domains/issueStatuses/statuses"
import type { UserSchema } from "$schemas/UsersTable"
import { JsonSchemaFastifyInstance } from "$types"
import { fail, ok } from "$utils/actionResult"
import { requireAuth } from "$utils/auth/securityHook"
import service from "$utils/service"
import { MAX_RECORDING_VIDEO_SIZE, isRecording, recordingRefusal } from "$utils/transcription"

const creationDraftFilesService = service("creationDraftFiles")

const UPLOAD_URL_EXPIRES_IN_SECONDS = 15 * 60
const MB = 1024 * 1024

/** A pending file of the draft and the URL to upload it to: the same files, sizes and recordings Alvy takes. */
export const createCreationDraftFile = async({ user, draftId, fileName, mimeType, size, durationSeconds }: {
  user: UserSchema | null
  draftId: number
  fileName: string
  mimeType: string
  size: number
  durationSeconds?: number
}) => {
  const found = await findDraft(user, draftId)
  if (found.error) {
    return fail(found.error.status, found.error.message)
  }
  const recording = isRecording({ mimeType })
  const refusal = recording
    ? recordingRefusal({ mimeType, size, durationSeconds })
    : ASSISTANT_IMAGE_MIME_TYPES.includes(mimeType) && size > MAX_ASSISTANT_IMAGE_SIZE
      ? `Images can be at most ${MAX_ASSISTANT_IMAGE_SIZE / MB} MB`
      : size > MAX_ASSISTANT_FILE_SIZE ? `Documents can be at most ${MAX_ASSISTANT_FILE_SIZE / MB} MB` : null
  if (refusal) {
    return fail(400, refusal)
  }
  const maxFiles = found.data.kind === CREATION_DRAFT_KIND.ISSUE ? MAX_ISSUE_DRAFT_FILES : MAX_DRAFT_FILES
  if (await creationDraftFilesService.count({ where: { draftId } }) >= maxFiles) {
    return fail(400, maxFiles === 1 ? "An issue draft takes one file" : `A draft can have at most ${maxFiles} files`)
  }

  const { url: uploadUrl, key: s3Key } = await creationDraftFilesBucket.putObjectSignedUrl(draftId, randomUUID(), {
    command: { ContentType: mimeType, ContentLength: size },
    presign: { expiresIn: UPLOAD_URL_EXPIRES_IN_SECONDS },
  })
  const { id } = await creationDraftFilesService.insert({
    draftId,
    s3Key,
    fileName: fileName.trim(),
    mimeType,
    size,
    durationSeconds: recording ? durationSeconds : null,
  })
  return ok({ file: await creationDraftFilesService.getOrFail(id, { columns: CREATION_DRAFT_FILE_COLUMNS }), uploadUrl })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/files/create",
    // the person's own draft only: checked by findDraft
    config: { security: requireAuth() },
    schema: {
      tags: ["creationDrafts"],
      operationId: "createCreationDraftFile",
      summary: "Add a pending file to a draft and get the URL to upload it to",
      description: "PUT the file to `uploadUrl` with the same `Content-Type`, then call `confirmCreationDraftFileUpload`. "
        + "A recording takes its `durationSeconds` and is transcribed in the background after the upload.",
      body: {
        type: "object",
        properties: {
          draftId: { type: "number" },
          fileName: { type: "string", maxLength: 255, pattern: "\\S" },
          mimeType: { type: "string", enum: ASSISTANT_FILE_MIME_TYPES },
          size: { type: "integer", minimum: 1, maximum: MAX_RECORDING_VIDEO_SIZE },
          durationSeconds: { type: "integer", minimum: 1 },
        },
        required: ["draftId", "fileName", "mimeType", "size"],
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: { file: creationDraftFileSchema, uploadUrl: { type: "string" } },
          required: ["file", "uploadUrl"],
        },
        400: messageSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await createCreationDraftFile({ user: req.user, ...req.body })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
