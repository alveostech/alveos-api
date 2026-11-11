import { attachmentsBucket } from "./conversation"
import { issueHandlerSchema } from "./issues"
import { SOURCE_SECURITY } from "./sourceViews"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_ATTACHMENT_STATUS } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { isAuthorized, requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { issueVisibleTo } from "$utils/auth/issueVisibility"
import service from "$utils/service"

const issueAttachmentsService = service("issueAttachments")
const issueSourcesService = service("issueSources")

const DOWNLOAD_URL_EXPIRES_IN_SECONDS = 5 * 60

/**
 * A short-lived URL to an attachment's file, downloaded under its own name. Only files a message
 * carries, the caller's own uploads waiting for one, or a source's file for whoever can see the issue's
 * sources (`canSeeSources`). Shared by the route and the MCP tool.
 */
export const getIssueAttachmentDownloadUrl = async({ userId, departmentId, issueId, attachmentId, canSeeSources = false }: {
  userId: number
  departmentId: number
  /** The issue the caller reached it through: someone it was shared with only gets that issue's files. */
  issueId?: number
  attachmentId: number
  /** The caller passes `SOURCE_SECURITY` on the issue: a source's file is theirs to open, whoever uploaded it. */
  canSeeSources?: boolean
}) => {
  const [attachment] = await issueAttachmentsService.list({
    where: {
      id: attachmentId,
      status: ISSUE_ATTACHMENT_STATUS.READY,
      issue: { departmentId, ...(issueId ? { id: issueId } : {}), ...issueVisibleTo(userId) },
    },
    limit: 1,
  })
  if (!attachment) {
    return fail(404, `Attachment ${attachmentId} not found`)
  }
  if (attachment.messageId === null && attachment.uploaderId !== userId) {
    const [source] = canSeeSources ? await issueSourcesService.list({ where: { attachmentId }, limit: 1 }) : []
    if (!source) {
      return fail(404, `Attachment ${attachmentId} not found`)
    }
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
      // someone the issue is only shared with doesn't see its sources, nor their files
      const canSeeSources = req.user ? await isAuthorized(req.user, SOURCE_SECURITY, handler) : false
      const result = await getIssueAttachmentDownloadUrl({ userId: req.user?.id ?? 0, departmentId, issueId: handler.targetIssueId, attachmentId, canSeeSources })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
