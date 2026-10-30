import { issueAttachmentSchema } from "./schema"
import { ATTACHMENT_COLUMNS, attachmentsBucket } from "./conversation"
import { issueHandlerSchema } from "./issues"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_ATTACHMENT_STATUS } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const issueAttachmentsService = service("issueAttachments")

/**
 * Marks the uploader's attachment as ready once its file is in storage, so a message can carry it.
 * Confirming twice is harmless. Shared by the route and the MCP tool.
 */
export const confirmIssueAttachmentUpload = async({ uploaderId, departmentId, attachmentId }: {
  uploaderId: number
  departmentId: number
  attachmentId: number
}) => {
  const [attachment] = await issueAttachmentsService.list({
    where: { id: attachmentId, uploaderId, issue: { departmentId } },
    limit: 1,
  })
  if (!attachment) {
    return fail(404, `Attachment ${attachmentId} not found`)
  }

  if (attachment.status === ISSUE_ATTACHMENT_STATUS.PENDING) {
    const { exists, size } = await attachmentsBucket.bucket.headObject(attachment.s3Key)
    if (!exists || size !== attachment.size) {
      return fail(409, "The attachment's file has not been uploaded")
    }
    await issueAttachmentsService.update(attachmentId, { status: ISSUE_ATTACHMENT_STATUS.READY })
  }

  return ok(await issueAttachmentsService.getOrFail(attachmentId, { columns: ATTACHMENT_COLUMNS }))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/attachments/confirm-upload",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.ISSUE_SHARED, USER_ROLE.PROJECT_ISSUE) },
    schema: {
      tags: ["issues"],
      operationId: "confirmIssueAttachmentUpload",
      summary: "Mark an attachment as ready once its file has been uploaded",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          attachmentId: { type: "number" },
        },
        required: ["handler", "attachmentId"],
      },
      response: {
        200: issueAttachmentSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, attachmentId } = req.body
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(handler)
      if (!departmentId) {
        return reply.status(404).send({ message: `Attachment ${attachmentId} not found` })
      }
      const result = await confirmIssueAttachmentUpload({ uploaderId: req.user?.id ?? 0, departmentId, attachmentId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
