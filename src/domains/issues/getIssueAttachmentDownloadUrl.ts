import { attachmentsBucket } from "./conversation"
import { issueHandlerSchema } from "./issues"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_ATTACHMENT_STATUS } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { issueVisibleTo } from "$utils/auth/issueVisibility"
import service from "$utils/service"

const issueAttachmentsService = service("issueAttachments")

const DOWNLOAD_URL_EXPIRES_IN_SECONDS = 5 * 60

/**
 * A short-lived URL to an attachment's file, downloaded under its own name. Only files a message
 * carries, or the caller's own uploads waiting for one. Shared by the route and the MCP tool.
 */
export const getIssueAttachmentDownloadUrl = async({ userId, departmentId, issueId, attachmentId }: {
  userId: number
  departmentId: number
  /** The issue the caller reached it through: someone it was shared with only gets that issue's files. */
  issueId?: number
  attachmentId: number
}) => {
  const [attachment] = await issueAttachmentsService.list({
    where: {
      id: attachmentId,
      status: ISSUE_ATTACHMENT_STATUS.READY,
      issue: { departmentId, ...(issueId ? { id: issueId } : {}), ...issueVisibleTo(userId) },
    },
    limit: 1,
  })
  if (!attachment || (attachment.messageId === null && attachment.uploaderId !== userId)) {
    return fail(404, `Attachment ${attachmentId} not found`)
  }

  const { url } = await attachmentsBucket.bucket.getObjectSignedUrl(attachment.s3Key, {
    command: { ResponseContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(attachment.fileName)}` },
    presign: { expiresIn: DOWNLOAD_URL_EXPIRES_IN_SECONDS },
  })

  return ok({ url })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/attachments/download-url",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.ISSUE_SHARED, USER_ROLE.PROJECT_ISSUE) },
    schema: {
      tags: ["issues"],
      operationId: "getIssueAttachmentDownloadUrl",
      summary: "Get a short-lived URL to download an attachment's file",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          attachmentId: { type: "number" },
        },
        required: ["handler", "attachmentId"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            url: { type: "string" },
          },
          required: ["url"],
          additionalProperties: false,
        },
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, attachmentId } = req.body
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(handler)
      if (!departmentId) {
        return reply.status(404).send({ message: `Attachment ${attachmentId} not found` })
      }
      const result = await getIssueAttachmentDownloadUrl({ userId: req.user?.id ?? 0, departmentId, issueId: handler.targetIssueId, attachmentId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
