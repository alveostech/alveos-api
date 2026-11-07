import { randomUUID } from "crypto"
import { issueAttachmentSchema } from "./schema"
import { ATTACHMENT_COLUMNS, ATTACHMENT_MIME_TYPES, MAX_ATTACHMENT_SIZE, attachmentsBucket } from "./conversation"
import { findIssueInDepartment, issueHandlerSchema } from "./issues"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"
import { MAX_RECORDING_VIDEO_SIZE, isRecording, recordingRefusal } from "$utils/transcription"

const issueAttachmentsService = service("issueAttachments")

const UPLOAD_URL_EXPIRES_IN_SECONDS = 15 * 60

type CreateIssueAttachmentInput = {
  uploaderId: number
  departmentId: number
  issueId: number
  fileName: string
  mimeType: string
  size: number
  /** Recordings only, measured in the browser (the server can't). */
  durationSeconds?: number
}

/** A pending attachment on the issue and the URL to upload its file to; shared by the route and the MCP tool. */
export const createIssueAttachment = async({ uploaderId, departmentId, issueId, fileName, mimeType, size, durationSeconds }: CreateIssueAttachmentInput) => {
  const recording = isRecording({ mimeType })
  const refusal = recording
    ? recordingRefusal({ mimeType, size, durationSeconds })
    : size > MAX_ATTACHMENT_SIZE ? `Files can be at most ${MAX_ATTACHMENT_SIZE / 1024 / 1024} MB` : null
  if (refusal) {
    return fail(400, refusal)
  }
  if (!(await findIssueInDepartment(departmentId, issueId))) {
    return fail(404, `Issue ${issueId} not found`)
  }

  // Content-Type and Content-Length are signed: the upload must match what was declared here
  const { url: uploadUrl, key: s3Key } = await attachmentsBucket.putObjectSignedUrl(issueId, randomUUID(), {
    command: { ContentType: mimeType, ContentLength: size },
    presign: { expiresIn: UPLOAD_URL_EXPIRES_IN_SECONDS },
  })
  const { id } = await issueAttachmentsService.insert({
    issueId,
    uploaderId,
    s3Key,
    fileName: fileName.trim(),
    mimeType,
    size,
    durationSeconds: recording ? durationSeconds : null,
  })
  const attachment = await issueAttachmentsService.getOrFail(id, { columns: ATTACHMENT_COLUMNS })

  return ok({ attachment, uploadUrl })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/attachments/create",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.ISSUE_SHARED, USER_ROLE.PROJECT_ISSUE) },
    schema: {
      tags: ["issues"],
      operationId: "createIssueAttachment",
      summary: "Create a pending attachment on an issue and get the URL to upload its file to",
      description: "PUT the file to `uploadUrl` with the same `Content-Type`, call `confirmIssueAttachmentUpload`, then post a message with its id in `attachmentIds`.",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
          // at least one non-whitespace character
          fileName: { type: "string", maxLength: 255, pattern: "\\S" },
          mimeType: { type: "string", enum: ATTACHMENT_MIME_TYPES },
          // the largest a type takes (videos); each type's own limit is checked in the handler
          size: { type: "integer", minimum: 1, maximum: MAX_RECORDING_VIDEO_SIZE },
          // recordings only (audio up to 300 MB, video up to 2 GB): up to two hours, as measured in the browser
          durationSeconds: { type: "integer", minimum: 1 },
        },
        required: ["handler", "issueId", "fileName", "mimeType", "size"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            attachment: issueAttachmentSchema,
            uploadUrl: { type: "string" },
          },
          required: ["attachment", "uploadUrl"],
        },
        400: messageSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(handler)
      if (!departmentId) {
        return reply.status(404).send({ message: `Issue ${input.issueId} not found` })
      }
      const result = await createIssueAttachment({ uploaderId: req.user?.id ?? 0, departmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
