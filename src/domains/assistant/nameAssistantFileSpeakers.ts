import { assistantFileDetailSchema } from "./schema"
import { assistantFileDetails } from "./files"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"
import { MAX_SPEAKER_NAME_LENGTH, nameTranscriptionSpeakers } from "$utils/transcription/speakers"

const assistantFilesService = service("assistantFiles")

/**
 * Names the speakers of one of the uploader's recordings, once transcribed; null takes a name back to the
 * suggestion. 404 for a file that isn't theirs or isn't a recording, 409 before it's transcribed.
 */
export const nameAssistantFileSpeakers = async({ uploaderId, organizationId, fileId, speakers }: {
  uploaderId: number
  organizationId: number
  fileId: number
  speakers: { label: string, name: string | null }[]
}) => {
  const [file] = await assistantFilesService.list({ where: { id: fileId, uploaderId, organizationId }, columns: { transcriptionId: true }, limit: 1 })
  if (!file?.transcriptionId) {
    return fail(404, `Recording ${fileId} not found`)
  }
  const named = await nameTranscriptionSpeakers(file.transcriptionId, speakers)
  if (named.error) {
    return named
  }
  const [detail] = await assistantFileDetails({ userId: uploaderId, organizationId, fileIds: [fileId] })
  return detail ? ok(detail) : fail(404, `Recording ${fileId} not found`)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/files/name-speakers",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["assistant"],
      operationId: "nameAssistantFileSpeakers",
      summary: "Name the speakers of one of my recordings for the assistant",
      description: "Speakers left out keep their name; `name: null` goes back to the suggested one. Alvy reads the names from the next question on.",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetOrganizationId: { type: "number" } },
            required: ["targetOrganizationId"],
          },
          fileId: { type: "number" },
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
        required: ["handler", "fileId", "speakers"],
      },
      response: {
        200: assistantFileDetailSchema,
        400: messageSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, fileId, speakers } = req.body
      const result = await nameAssistantFileSpeakers({ uploaderId: req.user?.id ?? 0, organizationId: handler.targetOrganizationId, fileId, speakers })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
