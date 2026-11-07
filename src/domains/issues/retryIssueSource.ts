import { processSourceRecording } from "./createIssueSource"
import { findIssueInDepartment, issueHandlerSchema } from "./issues"
import { queueSourceReview } from "./sourceRecordings"
import { SOURCE_SECURITY, findSourceView, issueSourceSchema } from "./sourceViews"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_SOURCE_STATUS } from "$types/issueSources"
import { fail, ok } from "$utils/actionResult"
import { resolveTargetDepartmentId } from "$utils/auth/securityHook"
import service from "$utils/service"
import { isRecording } from "$utils/transcription"

const issueSourcesService = service("issueSources")
const issueAttachmentsService = service("issueAttachments")

/** Sends a FAILED source to its review again, e.g. once the language model is back; a recording not yet transcribed is transcribed again first. */
export const retryIssueSource = async({ departmentId, issueId, sourceId }: { departmentId: number, issueId: number, sourceId: number }) => {
  const [source] = await issueSourcesService.list({ where: { id: sourceId, issueId }, limit: 1 })
  if (!source || !await findIssueInDepartment(departmentId, issueId)) {
    return fail(404, `Source ${sourceId} not found`)
  }
  if (source.status !== ISSUE_SOURCE_STATUS.FAILED) {
    return fail(409, "Only a failed source can be retried")
  }
  await issueSourcesService.update(sourceId, { status: ISSUE_SOURCE_STATUS.PROCESSING, failure: null })
  const attachment = await issueAttachmentsService.getOrFail(source.attachmentId)
  if (isRecording(attachment)) {
    await processSourceRecording(sourceId, attachment, departmentId)
  } else {
    await queueSourceReview(sourceId)
  }
  return ok(await findSourceView(issueId, sourceId))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/sources/retry",
    config: { security: SOURCE_SECURITY },
    schema: {
      tags: ["issues"],
      operationId: "retryIssueSource",
      summary: "Review a failed source again, in the background",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
          sourceId: { type: "number" },
        },
        required: ["handler", "issueId", "sourceId"],
      },
      response: {
        200: issueSourceSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, issueId, sourceId } = req.body
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(handler)
      if (!departmentId) {
        return reply.status(404).send({ message: `Source ${sourceId} not found` })
      }
      const result = await retryIssueSource({ departmentId, issueId, sourceId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
