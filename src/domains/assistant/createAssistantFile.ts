import { randomUUID } from "crypto"
import { assistantFileSchema } from "./schema"
import { ASSISTANT_FILE_COLUMNS, ASSISTANT_FILE_MIME_TYPES, ASSISTANT_IMAGE_MIME_TYPES, MAX_ASSISTANT_FILE_SIZE, MAX_ASSISTANT_IMAGE_SIZE, assistantFilesBucket } from "./files"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const assistantFilesService = service("assistantFiles")

const UPLOAD_URL_EXPIRES_IN_SECONDS = 15 * 60

type CreateAssistantFileInput = {
  uploaderId: number
  organizationId: number
  fileName: string
  mimeType: string
  size: number
}

/** A pending file for Alvy to read and the URL to upload it to. */
export const createAssistantFile = async({ uploaderId, organizationId, fileName, mimeType, size }: CreateAssistantFileInput) => {
  if (ASSISTANT_IMAGE_MIME_TYPES.includes(mimeType) && size > MAX_ASSISTANT_IMAGE_SIZE) {
    return fail(400, `Images can be at most ${MAX_ASSISTANT_IMAGE_SIZE / 1024 / 1024} MB`)
  }

  // Content-Type and Content-Length are signed: the upload must match what was declared here
  const { url: uploadUrl, key: s3Key } = await assistantFilesBucket.putObjectSignedUrl(organizationId, uploaderId, randomUUID(), {
    command: { ContentType: mimeType, ContentLength: size },
    presign: { expiresIn: UPLOAD_URL_EXPIRES_IN_SECONDS },
  })
  const { id } = await assistantFilesService.insert({ organizationId, uploaderId, s3Key, fileName: fileName.trim(), mimeType, size })
  const file = await assistantFilesService.getOrFail(id, { columns: ASSISTANT_FILE_COLUMNS })

  return ok({ file, uploadUrl })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/files/create",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["assistant"],
      operationId: "createAssistantFile",
      summary: "Create a pending file for the assistant to read and get the URL to upload it to",
      description: "PUT the file to `uploadUrl` with the same `Content-Type`, call `confirmAssistantFileUpload`, then send its id in `fileIds` with a question.",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetOrganizationId: { type: "number" } },
            required: ["targetOrganizationId"],
          },
          // at least one non-whitespace character
          fileName: { type: "string", maxLength: 255, pattern: "\\S" },
          mimeType: { type: "string", enum: ASSISTANT_FILE_MIME_TYPES },
          size: { type: "integer", minimum: 1, maximum: MAX_ASSISTANT_FILE_SIZE },
        },
        required: ["handler", "fileName", "mimeType", "size"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            file: assistantFileSchema,
            uploadUrl: { type: "string" },
          },
          required: ["file", "uploadUrl"],
        },
        400: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      const result = await createAssistantFile({ uploaderId: req.user?.id ?? 0, organizationId: handler.targetOrganizationId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
