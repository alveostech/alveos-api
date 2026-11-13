import { issueMessageSchema } from "./schema"
import { MAX_MESSAGE_ATTACHMENTS, MAX_MESSAGE_MENTIONS, MESSAGE_WITH } from "./conversation"
import { firstResponseFor } from "./sla"
import { findIssueInDepartment, isAssignable, issueHandlerSchema } from "./issues"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_ATTACHMENT_STATUS } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { transaction } from "$utils/drizzle/transaction"
import { currentIssueOrigin } from "./originContext"
import { currentIssueSourceId } from "./sourceContext"
import service from "$utils/service"

const issuesService = service("issues")
const issueMessagesService = service("issueMessages")
const issueMentionsService = service("issueMentions")
const issueAttachmentsService = service("issueAttachments")

type PostIssueMessageInput = {
  authorId: number
  departmentId: number
  issueId: number
  body: string
  internal: boolean
  /** People to notify; only members of the issue's department can be mentioned. */
  mentionedUserIds?: number[]
  /** The author's ready uploads on this issue, not carried by another message yet. */
  attachmentIds?: number[]
}

/** Posts a reply or an internal note on an issue; shared by the route and the MCP tool. */
export const postIssueMessage = async({
  authorId,
  departmentId,
  issueId,
  body,
  internal,
  mentionedUserIds = [],
  attachmentIds = [],
}: PostIssueMessageInput) => {
  const issue = await findIssueInDepartment(departmentId, issueId)
  if (!issue) {
    return fail(404, `Issue ${issueId} not found`)
  }

  const attachmentIdSet = [...new Set(attachmentIds)]
  if (attachmentIdSet.length > 0) {
    const attachments = await issueAttachmentsService.list({
      where: {
        id: { in: attachmentIdSet },
        issueId,
        uploaderId: authorId,
        status: ISSUE_ATTACHMENT_STATUS.READY,
        messageId: { isNull: true },
      },
      columns: { id: true },
    })
    if (attachments.length !== attachmentIdSet.length) {
      return fail(400, "Attachments must be your confirmed uploads on this issue, not sent yet")
    }
  }

  // mentioning yourself notifies nobody
  const mentioned = [...new Set(mentionedUserIds)].filter(userId => userId !== authorId)
  const members = await Promise.all(mentioned.map(userId => isAssignable(departmentId, userId, issue.projectId)))
  if (members.includes(false)) {
    return fail(400, "Only members of the issue's department or project can be mentioned")
  }

  const messageId = await transaction(async() => {
    const message = await issueMessagesService.insert({ issueId, authorId, body: body.trim(), internal, sourceId: currentIssueSourceId(), origin: currentIssueOrigin() })
    if (attachmentIdSet.length > 0) {
      await issueAttachmentsService.update(attachmentIdSet, { messageId: message.id })
    }
    if (mentioned.length > 0) {
      await issueMentionsService.insert(mentioned.map(userId => ({ messageId: message.id, issueId, userId })))
    }
    // a new message counts as activity: the issue rises in lists sorted by last update; it can be the SLA's first response
    await issuesService.update(issueId, { updateTimestamp: new Date(), ...firstResponseFor(issue, { authorId, internal }) })
    return message.id
  })

  return ok(await issueMessagesService.getOrFail(messageId, {
    columns: { id: true, body: true, internal: true, sourceId: true, origin: true, creationTimestamp: true },
    with: MESSAGE_WITH,
  }))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/messages/post",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.ISSUE_SHARED, USER_ROLE.PROJECT_ISSUE) },
    schema: {
      tags: ["issues"],
      operationId: "postIssueMessage",
      summary: "Post a reply or an internal note on an issue, with mentions and attachments",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
          // Markdown; at least one non-whitespace character
          body: { type: "string", maxLength: 20000, pattern: "\\S" },
          // a note only the team sees, rather than a reply the requester sees too
          internal: { type: "boolean" },
          mentionedUserIds: { type: "array", maxItems: MAX_MESSAGE_MENTIONS, items: { type: "number" } },
          attachmentIds: { type: "array", maxItems: MAX_MESSAGE_ATTACHMENTS, items: { type: "number" } },
        },
        required: ["handler", "issueId", "body", "internal"],
      },
      response: {
        200: issueMessageSchema,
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
      const result = await postIssueMessage({ authorId: req.user?.id ?? 0, departmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
