import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_SOURCE_STATUS } from "$types/issueSources"
import { issueInReachOf } from "$utils/auth/issueVisibility"
import { requireAuth } from "$utils/auth/securityHook"
import service from "$utils/service"

const issueSourcesService = service("issueSources")

// My work shows them all at once: past this, the oldest wait their turn
const MAX_SOURCES = 50

/** The sources `userId` uploaded whose review waits for someone, on issues they still reach; oldest first. */
export const listMySourcesToReview = async(userId: number) => {
  const rows = await issueSourcesService.list({
    where: { uploaderId: userId, status: ISSUE_SOURCE_STATUS.TO_REVIEW, issue: issueInReachOf(userId) },
    columns: { id: true, review: true, creationTimestamp: true },
    with: {
      attachment: { columns: { fileName: true, mimeType: true } },
      issue: { columns: { id: true, title: true, number: true }, with: { department: { columns: { issuePrefix: true } } } },
    },
    orderBy: { creationTimestamp: "asc", id: "asc" },
    limit: MAX_SOURCES,
  })
  return rows.map(({ id, review, creationTimestamp, attachment, issue }) => ({
    id,
    fileName: attachment.fileName,
    mimeType: attachment.mimeType,
    proposedChanges: review?.changes.length ?? 0,
    creationTimestamp: creationTimestamp.toISOString(),
    issue: { id: issue.id, title: issue.title, key: `${issue.department.issuePrefix}-${issue.number}` },
  }))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/sources/list-mine",
    config: { security: requireAuth() },
    schema: {
      tags: ["issues"],
      operationId: "listMySourcesToReview",
      summary: "List the sources I uploaded whose proposed changes wait for review, across my issues",
      // nothing to send, but a body makes the SDK send JSON like the other routes
      body: { type: "object", properties: {} },
      response: {
        200: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "number" },
              fileName: { type: "string" },
              mimeType: { type: "string" },
              proposedChanges: { type: "number" },
              creationTimestamp: { type: "string", format: "date-time" },
              issue: {
                type: "object",
                properties: { id: { type: "number" }, title: { type: "string" }, key: { type: "string" } },
                required: ["id", "title", "key"],
              },
            },
            required: ["id", "fileName", "mimeType", "proposedChanges", "creationTimestamp", "issue"],
          },
        },
      },
    },
    handler: async(req, reply) => reply.send(await listMySourcesToReview(req.user?.id ?? 0)),
  })
}
