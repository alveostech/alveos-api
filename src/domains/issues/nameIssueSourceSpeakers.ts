import { findIssueInDepartment, issueHandlerSchema } from "./issues"
import { SOURCE_SECURITY, findSourceView, issueSourceSchema } from "./sourceViews"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { fail, ok } from "$utils/actionResult"
import { resolveTargetDepartmentId } from "$utils/auth/securityHook"
import service from "$utils/service"
import { MAX_SPEAKER_NAME_LENGTH, nameTranscriptionSpeakers } from "$utils/transcription/speakers"

const issueSourcesService = service("issueSources")

/**
 * Names the speakers of a source's recording, once transcribed; null takes a name back to the suggestion.
 * A review already made keeps the names it was made with. 404 for a source that isn't a recording of the
 * issue, 409 before it's transcribed.
 */
export const nameIssueSourceSpeakers = async({ departmentId, issueId, sourceId, speakers }: {
  departmentId: number
  issueId: number
  sourceId: number
  speakers: { label: string, name: string | null }[]
}) => {
  const [source] = await issueSourcesService.list({ where: { id: sourceId, issueId }, with: { attachment: { columns: { transcriptionId: true } } }, limit: 1 })
  if (!source?.attachment.transcriptionId || !await findIssueInDepartment(departmentId, issueId)) {
    return fail(404, `Recording source ${sourceId} not found`)
  }
  const named = await nameTranscriptionSpeakers(source.attachment.transcriptionId, speakers)
  if (named.error) {
    return named
  }
  const view = await findSourceView(issueId, sourceId)
  return view ? ok(view) : fail(404, `Recording source ${sourceId} not found`)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/sources/name-speakers",
    config: { security: SOURCE_SECURITY },
    schema: {
      tags: ["issues"],
      operationId: "nameIssueSourceSpeakers",
      summary: "Name the speakers of a source's recording",
      description: "Speakers left out keep their name; `name: null` goes back to the suggested one. A review already made keeps the names it was made with.",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
          sourceId: { type: "number" },
          speakers: {
            type: "array",
            minItems: 1,
            items: {
              type: "object",
              properties: {
                label: { type: "string" },
                name: { type: ["string", "null"], maxLength: MAX_SPEAKER_NAME_LENGTH },
              },
              required: ["label", "name"],
              additionalProperties: false,
            },
          },
        },
        required: ["handler", "issueId", "sourceId", "speakers"],
      },
      response: {
        200: issueSourceSchema,
        400: messageSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, issueId, sourceId, speakers } = req.body
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(handler)
      if (!departmentId) {
        return reply.status(404).send({ message: `Source ${sourceId} not found` })
      }
      const result = await nameIssueSourceSpeakers({ departmentId, issueId, sourceId, speakers })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
