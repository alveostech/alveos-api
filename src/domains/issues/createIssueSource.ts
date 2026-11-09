import { findIssueInDepartment, issueHandlerSchema } from "./issues"
import { MAX_MODEL_IMAGE_SIZE, MODEL_DOCUMENT_MIME_TYPES, MODEL_IMAGE_MIME_TYPES } from "$utils/fileForModel"
import { SOURCE_SECURITY, findSourceView, issueSourceSchema } from "./sourceViews"
import { queueSourceReview } from "./sourceRecordings"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { createTranscription, queueTranscription } from "$jobs/transcriptions"
import type { IssueAttachmentSchema } from "$schemas/IssueAttachmentsTable"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_ATTACHMENT_STATUS } from "$types/issues"
import { TRANSCRIPTION_SOURCE, TRANSCRIPTION_STATUS } from "$types/transcriptions"
import { fail, ok } from "$utils/actionResult"
import { resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"
import { isRecording } from "$utils/transcription"

const issueAttachmentsService = service("issueAttachments")
const issueSourcesService = service("issueSources")
const transcriptionsService = service("transcriptions")
const departmentsService = service("departments")

/**
 * Has a source's recording transcribed, its review following once that's over (`issueAttachmentTranscribed`).
 * A recording already transcribed (a retried source) goes straight to its review.
 */
export const processSourceRecording = async(sourceId: number, attachment: IssueAttachmentSchema, departmentId: number) => {
  const done = attachment.transcriptionId ? await transcriptionsService.get(attachment.transcriptionId) : null
  if (done?.status === TRANSCRIPTION_STATUS.DONE) {
    await queueSourceReview(sourceId)
    return
  }
  const { organizationId } = await departmentsService.getOrFail(departmentId)
  // linked before it's queued, so the job always finds its source
  const transcription = await transaction(async() => {
    const created = await createTranscription({
      organizationId,
      uploaderId: attachment.uploaderId,
      source: TRANSCRIPTION_SOURCE.ISSUE_ATTACHMENT,
      s3Key: attachment.s3Key,
      mimeType: attachment.mimeType,
      durationSeconds: attachment.durationSeconds ?? 0,
    })
    await issueAttachmentsService.update(attachment.id, { transcriptionId: created.id })
    return created
  })
  await queueTranscription(transcription.id)
}

/**
 * Makes one of the uploader's attachments on the issue a source, and queues its review. The attachment
 * must be ready, not carried by a message, and a document or an image the model reads.
 */
export const createIssueSource = async({ uploaderId, departmentId, issueId, attachmentId }: {
  uploaderId: number
  departmentId: number
  issueId: number
  attachmentId: number
}) => {
  if (!await findIssueInDepartment(departmentId, issueId)) {
    return fail(404, `Issue ${issueId} not found`)
  }
  const [attachment] = await issueAttachmentsService.list({
    where: { id: attachmentId, issueId, uploaderId, status: ISSUE_ATTACHMENT_STATUS.READY, messageId: { isNull: true } },
    limit: 1,
  })
  if (!attachment) {
    return fail(404, `Attachment ${attachmentId} not found`)
  }
  const image = MODEL_IMAGE_MIME_TYPES.includes(attachment.mimeType)
  const recording = isRecording(attachment)
  if (!image && !recording && !MODEL_DOCUMENT_MIME_TYPES.includes(attachment.mimeType)) {
    return fail(400, "Only documents (PDF, Word, text, Markdown), images and recordings can be sources")
  }
  if (image && attachment.size > MAX_MODEL_IMAGE_SIZE) {
    return fail(400, `Images can be at most ${MAX_MODEL_IMAGE_SIZE / 1024 / 1024} MB`)
  }
  const [existing] = await issueSourcesService.list({ where: { attachmentId }, limit: 1 })
  if (existing) {
    return fail(409, "The attachment is already a source")
  }

  const source = await issueSourcesService.insert({ issueId, attachmentId, uploaderId })
  if (recording) {
    await processSourceRecording(source.id, attachment, departmentId)
  } else {
    await queueSourceReview(source.id)
  }
  return ok(await findSourceView(issueId, source.id))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/sources/create",
    config: { security: SOURCE_SECURITY },
    schema: {
      tags: ["issues"],
      operationId: "createIssueSource",
      summary: "Make an uploaded attachment a source of the issue: the language model reviews it in the background",
      description: "Upload the file with `createIssueAttachment` and `confirmIssueAttachmentUpload` first. The source starts PROCESSING; "
        + "`listIssueSources` shows it TO_REVIEW (with its proposed changes) or FAILED once the review is done. "
        + "A recording is transcribed first (still PROCESSING), then reviewed from its transcript.",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
          attachmentId: { type: "number" },
        },
        required: ["handler", "issueId", "attachmentId"],
      },
      response: {
        200: issueSourceSchema,
        400: messageSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, issueId, attachmentId } = req.body
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(handler)
      if (!departmentId) {
        return reply.status(404).send({ message: `Issue ${issueId} not found` })
      }
      const result = await createIssueSource({ uploaderId: req.user?.id ?? 0, departmentId, issueId, attachmentId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
