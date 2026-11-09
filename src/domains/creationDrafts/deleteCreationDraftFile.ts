import { findDraft } from "./drafts"
import { creationDraftFilesBucket } from "./files"
import { messageSchema } from "$domains/issueStatuses/statuses"
import type { UserSchema } from "$schemas/UsersTable"
import { JsonSchemaFastifyInstance } from "$types"
import { fail, ok } from "$utils/actionResult"
import { requireAuth } from "$utils/auth/securityHook"
import service from "$utils/service"

const creationDraftFilesService = service("creationDraftFiles")

/** Takes a file out of an OPEN draft: the model doesn't read it any more, and it won't go to the knowledge base. */
export const deleteCreationDraftFile = async({ user, draftId, fileId }: { user: UserSchema | null, draftId: number, fileId: number }) => {
  const found = await findDraft(user, draftId)
  if (found.error) {
    return fail(found.error.status, found.error.message)
  }
  const [file] = await creationDraftFilesService.list({ where: { id: fileId, draftId }, limit: 1 })
  if (!file) {
    return fail(404, `File ${fileId} not found`)
  }
  await creationDraftFilesService.delete(fileId)
  await creationDraftFilesBucket.bucket.deleteObject(file.s3Key).catch((error: unknown) => {
    console.error(`Draft file ${file.s3Key} not deleted`, error)
  })
  return ok(null)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/files/delete",
    // the person's own draft only: checked by findDraft
    config: { security: requireAuth() },
    schema: {
      tags: ["creationDrafts"],
      operationId: "deleteCreationDraftFile",
      summary: "Remove a file from a draft",
      body: {
        type: "object",
        properties: { draftId: { type: "number" }, fileId: { type: "number" } },
        required: ["draftId", "fileId"],
        additionalProperties: false,
      },
      response: {
        200: { type: "object", properties: {}, additionalProperties: false },
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await deleteCreationDraftFile({ user: req.user, ...req.body })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send({})
    },
  })
}
