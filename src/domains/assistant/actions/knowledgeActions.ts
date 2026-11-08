import { randomUUID } from "crypto"
import { z } from "zod"
import { createKnowledgeArticle } from "$domains/knowledge/createKnowledgeArticle"
import { DOCUMENT_MIME_TYPES, MAX_ARTICLE_CONTENT_LENGTH, documentsBucket } from "$domains/knowledge/items"
import { type KnowledgeSpace, writeSpaceSecurity } from "$domains/knowledge/space"
import { updateKnowledgeArticle } from "$domains/knowledge/updateKnowledgeArticle"
import { ASSISTANT_FILE_STATUS } from "$types/assistant"
import { KNOWLEDGE_DOCUMENT_STATUS, KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"
import { assistantFilesBucket } from "../files"
import { type ActionContext, defineAction } from "./defineAction"

const assistantFilesService = service("assistantFiles")
const departmentsService = service("departments")
const knowledgeItemsService = service("knowledgeItems")
const organizationsService = service("organizations")

const spaceInput = z.number().int().nullable()
  .describe("The department whose knowledge space it goes in, or null for the organization's own space")
const titleInput = z.string().trim().min(1).max(255)
const contentInput = z.string().trim().min(1).max(MAX_ARTICLE_CONTENT_LENGTH).describe("Markdown, with # headings")

/** A space of the organization and its name; `null` for a department that isn't the organization's. */
const findSpace = async({ organizationId }: ActionContext, departmentId: number | null) => {
  if (departmentId === null) {
    const organization = await organizationsService.get(organizationId)
    return organization ? { space: { organizationId, departmentId: null, projectId: null } as KnowledgeSpace, name: organization.name } : null
  }
  const [department] = await departmentsService.list({ where: { id: departmentId, organizationId }, limit: 1 })
  return department ? { space: { organizationId, departmentId, projectId: null } as KnowledgeSpace, name: department.name } : null
}

const spaceTarget = ({ organizationId }: ActionContext, { departmentId }: { departmentId: number | null }) =>
  departmentId === null ? { targetOrganizationId: organizationId } : { targetDepartmentId: departmentId }

const spaceNotFound = "Knowledge space not found: use null for the organization's or a department id from the prompt"

const CONFIRM_NOTE = "It only happens once the person confirms it in the app: say it's proposed, never that it's done. "
  + "Only admins of the space can confirm it."

export const createArticleDraftAction = defineAction({
  tool: {
    name: "propose_create_article_draft",
    description: "Propose a new knowledge base article, saved as a draft that admins of its space review and publish, "
      + `e.g. a procedure written from a shared file. Search first: if an article already covers it, propose updating that one instead. ${CONFIRM_NOTE}`,
  },
  input: z.strictObject({ departmentId: spaceInput, title: titleInput, content: contentInput }),
  security: writeSpaceSecurity,
  async prepare(ctx, input) {
    const found = await findSpace(ctx, input.departmentId)
    if (!found) {
      return fail(404, spaceNotFound)
    }
    return ok({ stored: input, preview: { space: found.name, title: input.title, content: input.content } })
  },
  target: (ctx, stored) => spaceTarget(ctx, stored),
  async execute(ctx, { departmentId, title, content }) {
    const found = await findSpace(ctx, departmentId)
    if (!found) {
      return fail(404, "The knowledge space no longer exists")
    }
    const result = await createKnowledgeArticle({
      space: found.space,
      folderId: null,
      title,
      content,
      isDraft: true,
      author: { id: ctx.user.id, name: ctx.user.name },
    })
    return result.error
      ? result
      : ok({ kind: "knowledgeItem" as const, itemId: result.data.id, departmentId, folderId: null, title: result.data.title })
  },
})

export const updateArticleAction = defineAction({
  tool: {
    name: "propose_update_article",
    description: "Propose rewriting a published knowledge base article with newer information, e.g. from a shared file. "
      + "Read it with read_knowledge_item first and send its whole new content, keeping what's still true. "
      + `The person sees what changes before confirming. ${CONFIRM_NOTE}`,
  },
  input: z.strictObject({ itemId: z.number().int().describe("The article's id"), title: titleInput, content: contentInput }),
  security: writeSpaceSecurity,
  async prepare(ctx, { itemId, title, content }) {
    const [article] = await knowledgeItemsService.list({
      where: { id: itemId, organizationId: ctx.organizationId, type: KNOWLEDGE_ITEM_TYPE.ARTICLE, isDraft: false },
      limit: 1,
    })
    const found = article && await findSpace(ctx, article.departmentId)
    if (!article || !found) {
      return fail(404, `Article ${itemId} not found`)
    }
    return ok({
      // confirming it later must not overwrite an edit made meanwhile
      stored: { itemId, departmentId: article.departmentId, folderId: article.folderId, title, content, baseUpdate: article.updateTimestamp.toISOString() },
      preview: { space: found.name, title, content, before: { title: article.title, content: article.content ?? "" } },
    })
  },
  target: (ctx, stored) => spaceTarget(ctx, stored),
  async execute(ctx, { itemId, departmentId, folderId, title, content, baseUpdate }) {
    const article = await knowledgeItemsService.get(itemId)
    if (article && article.updateTimestamp.toISOString() !== baseUpdate) {
      return fail(409, "The article was edited after Alvy proposed this: ask again to start from its current version")
    }
    const result = await updateKnowledgeArticle({ space: { organizationId: ctx.organizationId, departmentId, projectId: null }, itemId, title, content })
    return result.error ? result : ok({ kind: "knowledgeItem" as const, itemId, departmentId, folderId, title: result.data.title })
  },
})

export const saveFileToKnowledgeAction = defineAction({
  tool: {
    name: "propose_save_file_to_knowledge",
    description: "Propose adding a document the person shared in this conversation (PDF, Word, text) to a knowledge base space as it is, "
      + `so it's searchable by everyone who reads that space. Images can't be added. ${CONFIRM_NOTE}`,
  },
  input: z.strictObject({
    fileId: z.number().int().describe("The shared file's id, as listed in the prompt"),
    departmentId: spaceInput,
    title: titleInput.optional().describe("Its title in the knowledge base; the file name if omitted"),
  }),
  security: writeSpaceSecurity,
  async prepare(ctx, { fileId, departmentId, title }) {
    const [file] = await assistantFilesService.list({
      where: { id: fileId, uploaderId: ctx.user.id, organizationId: ctx.organizationId, status: ASSISTANT_FILE_STATUS.READY },
      limit: 1,
    })
    if (!file) {
      return fail(404, `File ${fileId} not found`)
    }
    if (!DOCUMENT_MIME_TYPES.includes(file.mimeType)) {
      return fail(400, "Only documents (PDF, Word, text, Markdown) can be added to the knowledge base")
    }
    const found = await findSpace(ctx, departmentId)
    if (!found) {
      return fail(404, spaceNotFound)
    }
    const itemTitle = title ?? file.fileName
    return ok({ stored: { fileId, departmentId, title: itemTitle }, preview: { space: found.name, fileName: file.fileName, title: itemTitle } })
  },
  target: (ctx, stored) => spaceTarget(ctx, stored),
  async execute(ctx, { fileId, departmentId, title }) {
    const [file] = await assistantFilesService.list({ where: { id: fileId, uploaderId: ctx.user.id, organizationId: ctx.organizationId }, limit: 1 })
    const object = file && await assistantFilesBucket.bucket.getObject(file.s3Key)
    if (!file || !object?.Body) {
      return fail(404, "The file is no longer there")
    }
    // a copy of its own: the knowledge base outlives the conversation's files
    const s3Key = documentsBucket.key(ctx.organizationId, randomUUID())
    await documentsBucket.bucket.put(s3Key, { command: { Body: await object.Body.transformToByteArray(), ContentType: file.mimeType } })
    // a confirmed upload: the indexer picks it up (its index status starts PENDING)
    const item = await knowledgeItemsService.insert({
      organizationId: ctx.organizationId,
      departmentId,
      folderId: null,
      type: KNOWLEDGE_ITEM_TYPE.DOCUMENT,
      title,
      authorId: ctx.user.id,
      s3Key,
      mimeType: file.mimeType,
      size: file.size,
      documentStatus: KNOWLEDGE_DOCUMENT_STATUS.READY,
    })
    return ok({ kind: "knowledgeItem" as const, itemId: item.id, departmentId, folderId: null, title })
  },
})
