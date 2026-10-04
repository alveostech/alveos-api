import { randomUUID } from "crypto"
import { knowledgeItemSchema } from "./schema"
import { DOCUMENT_MIME_TYPES, MAX_DOCUMENT_SIZE, documentsBucket, toKnowledgeItem } from "./items"
import { isInSpace, resolveSpace, spaceHandlerSchema, writeSpaceSecurity } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import { KNOWLEDGE_DOCUMENT_STATUS, KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import service from "$utils/service"

const knowledgeFoldersService = service("knowledgeFolders")
const knowledgeItemsService = service("knowledgeItems")

const UPLOAD_URL_EXPIRES_IN_SECONDS = 15 * 60

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/documents/create",
    config: { security: writeSpaceSecurity },
    schema: {
      tags: ["knowledge"],
      operationId: "createKnowledgeDocument",
      summary: "Create a pending document and get the URL to upload its file to",
      description: "PUT the file to `uploadUrl` with the same `Content-Type`, then call `confirmKnowledgeDocumentUpload`. Until then the document is not listed.",
      body: {
        type: "object",
        properties: {
          handler: spaceHandlerSchema,
          // null (or omitted) for a document at the root of the space
          folderId: { type: ["number", "null"] },
          // the file name; at least one non-whitespace character
          title: { type: "string", maxLength: 255, pattern: "\\S" },
          mimeType: { type: "string", enum: DOCUMENT_MIME_TYPES },
          size: { type: "integer", minimum: 1, maximum: MAX_DOCUMENT_SIZE },
        },
        required: ["handler", "title", "mimeType", "size"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            item: knowledgeItemSchema,
            uploadUrl: { type: "string" },
          },
          required: ["item", "uploadUrl"],
        },
        404: {
          type: "object",
          properties: {
            message: { type: "string" },
          },
          required: ["message"],
          additionalProperties: false,
        },
      },
    },
    handler: async(req, reply) => {
      const space = await resolveSpace(req.body.handler)
      if (!space) {
        return reply.status(404).send({ message: "Knowledge space not found" })
      }

      const folderId = req.body.folderId ?? null
      const { mimeType, size } = req.body
      const title = req.body.title.trim()

      if (folderId !== null) {
        const folder = await knowledgeFoldersService.get(folderId)
        if (!folder || !isInSpace(folder, space)) {
          return reply.status(404).send({ message: `Folder ${folderId} not found` })
        }
      }

      // Content-Type and Content-Length are signed: the upload must match what was declared here
      const { url: uploadUrl, key: s3Key } = await documentsBucket.putObjectSignedUrl(space.organizationId, randomUUID(), {
        command: { ContentType: mimeType, ContentLength: size },
        presign: { expiresIn: UPLOAD_URL_EXPIRES_IN_SECONDS },
      })

      const author = req.user ? { id: req.user.id, name: req.user.name } : null
      const item = await knowledgeItemsService.insert({
        ...space,
        folderId,
        type: KNOWLEDGE_ITEM_TYPE.DOCUMENT,
        title,
        authorId: author?.id ?? null,
        s3Key,
        mimeType,
        size,
        documentStatus: KNOWLEDGE_DOCUMENT_STATUS.PENDING,
      })

      return reply.send({ item: toKnowledgeItem({ ...item, author }), uploadUrl })
    },
  })
}
