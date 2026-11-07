import { assistantFileDetailSchema } from "./schema"
import { MAX_CONVERSATION_FILES, assistantFileDetails } from "./files"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/files/get",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["assistant"],
      operationId: "getAssistantFiles",
      summary: "My files for the assistant, with how each recording's transcription went",
      description: "Poll it while a recording is TRANSCRIBING: it becomes READY (with its speakers to name) or FAILED. Ids that aren't mine are left out.",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetOrganizationId: { type: "number" } },
            required: ["targetOrganizationId"],
          },
          fileIds: { type: "array", minItems: 1, maxItems: MAX_CONVERSATION_FILES, items: { type: "number" } },
        },
        required: ["handler", "fileIds"],
      },
      response: {
        200: { type: "array", items: assistantFileDetailSchema },
      },
    },
    handler: async(req, reply) => {
      const { handler, fileIds } = req.body
      return reply.send(await assistantFileDetails({ userId: req.user?.id ?? 0, organizationId: handler.targetOrganizationId, fileIds }))
    },
  })
}
