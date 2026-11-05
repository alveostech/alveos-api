import { assistantFileSchema } from "./schema"
import { ASSISTANT_FILE_COLUMNS, assistantFilesBucket } from "./files"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { ASSISTANT_FILE_STATUS } from "$types/assistant"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const assistantFilesService = service("assistantFiles")

/** Marks the uploader's file as ready once it's in storage, so a question can carry it. Confirming twice is harmless. */
export const confirmAssistantFileUpload = async({ uploaderId, organizationId, fileId }: {
  uploaderId: number
  organizationId: number
  fileId: number
}) => {
  const [file] = await assistantFilesService.list({
    where: { id: fileId, uploaderId, organizationId },
    limit: 1,
  })
  if (!file) {
    return fail(404, `File ${fileId} not found`)
  }

  if (file.status === ASSISTANT_FILE_STATUS.PENDING) {
    const { exists, size } = await assistantFilesBucket.bucket.headObject(file.s3Key)
    if (!exists || size !== file.size) {
      return fail(409, "The file has not been uploaded")
    }
    await assistantFilesService.update(fileId, { status: ASSISTANT_FILE_STATUS.READY })
  }

  return ok(await assistantFilesService.getOrFail(fileId, { columns: ASSISTANT_FILE_COLUMNS }))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/files/confirm-upload",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["assistant"],
      operationId: "confirmAssistantFileUpload",
      summary: "Mark a file for the assistant as ready once it has been uploaded",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetOrganizationId: { type: "number" } },
            required: ["targetOrganizationId"],
          },
          fileId: { type: "number" },
        },
        required: ["handler", "fileId"],
      },
      response: {
        200: assistantFileSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await confirmAssistantFileUpload({ uploaderId: req.user?.id ?? 0, organizationId: req.body.handler.targetOrganizationId, fileId: req.body.fileId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
