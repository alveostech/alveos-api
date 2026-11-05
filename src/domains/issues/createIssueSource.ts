import { findIssueInDepartment, issueHandlerSchema } from "./issues"
import { MAX_SOURCE_IMAGE_SIZE, SOURCE_DOCUMENT_MIME_TYPES, SOURCE_IMAGE_MIME_TYPES } from "./sources"
import { SOURCE_SECURITY, findSourceView, issueSourceSchema } from "./sourceViews"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { enqueue } from "$jobs/boss"
import { issueSourceReviewsQueue } from "$jobs/issueSourceReviews"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_ATTACHMENT_STATUS } from "$types/issues"
import { ISSUE_SOURCE_FAILURE, ISSUE_SOURCE_STATUS } from "$types/issueSources"
import { fail, ok } from "$utils/actionResult"
import { resolveTargetDepartmentId } from "$utils/auth/securityHook"
import service from "$utils/service"

const issueAttachmentsService = service("issueAttachments")
const issueSourcesService = service("issueSources")

/** Sends a PROCESSING source to its review in the background; if the queue isn't there, it fails at once. */
export const queueSourceReview = async(sourceId: number) => {
  try {
    await enqueue(issueSourceReviewsQueue, { sourceId })
  } catch (error) {
    console.error(`Issue source ${sourceId} couldn't be queued`, error)
    await issueSourcesService.update(sourceId, { status: ISSUE_SOURCE_STATUS.FAILED, failure: ISSUE_SOURCE_FAILURE.FAILED })
  }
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
  const image = SOURCE_IMAGE_MIME_TYPES.includes(attachment.mimeType)
  if (!image && !SOURCE_DOCUMENT_MIME_TYPES.includes(attachment.mimeType)) {
    return fail(400, "Only documents (PDF, Word, text, Markdown) and images can be sources")
  }
  if (image && attachment.size > MAX_SOURCE_IMAGE_SIZE) {
    return fail(400, `Images can be at most ${MAX_SOURCE_IMAGE_SIZE / 1024 / 1024} MB`)
  }
  const [existing] = await issueSourcesService.list({ where: { attachmentId }, limit: 1 })
  if (existing) {
    return fail(409, "The attachment is already a source")
  }

  const source = await issueSourcesService.insert({ issueId, attachmentId, uploaderId })
  await queueSourceReview(source.id)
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
        + "`listIssueSources` shows it TO_REVIEW (with its proposed changes) or FAILED once the review is done.",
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
