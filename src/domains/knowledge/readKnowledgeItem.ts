import { publishedItemsWhere } from "./items"
import { readableSpaces } from "./space"
import { readableSpacesWhere } from "./ranking"
import { KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"
import { PermanentIndexError, extractText } from "$utils/knowledgeIndex/extractText"

const knowledgeItemsService = service("knowledgeItems")

// characters returned per call: a long document is read in several, from `nextOffset`
export const MAX_READ_CHARS = 40_000

/**
 * The full text of a knowledge item the user can read in an organization (its own space, or a
 * department space they read): an article's Markdown, a document's text extracted from its file.
 * Websites aren't fetched yet: only their URL. Long texts come `MAX_READ_CHARS` at a time from `offset`.
 */
export const readKnowledgeItem = async({ userId, organizationId, itemId, offset = 0 }: {
  userId: number
  organizationId: number
  itemId: number
  offset?: number
}) => {
  const [item] = await knowledgeItemsService.list({
    where: {
      id: itemId,
      ...readableSpacesWhere(await readableSpaces(userId, organizationId)),
      ...publishedItemsWhere,
    },
    limit: 1,
  })
  // also for an item that exists but isn't readable: its existence stays hidden
  if (!item) {
    return fail(404, `Knowledge item ${itemId} not found`)
  }

  let text: string | null = null
  switch (item.type) {
    case KNOWLEDGE_ITEM_TYPE.ARTICLE:
      text = item.content ?? ""
      break
    case KNOWLEDGE_ITEM_TYPE.DOCUMENT:
      try {
        // an image has no text: like a website, only its title
        text = (await extractText(item))?.body ?? null
      } catch (error) {
        if (error instanceof PermanentIndexError) {
          return fail(400, `The document's text can't be read: ${error.message}`)
        }
        throw error
      }
      break
    case KNOWLEDGE_ITEM_TYPE.WEBSITE:
      break
  }

  const end = text === null ? 0 : Math.min(offset + MAX_READ_CHARS, text.length)
  return ok({
    id: item.id,
    type: item.type,
    title: item.title,
    // WEBSITE only: its page isn't fetched yet, `text` is null
    url: item.url,
    departmentId: item.departmentId,
    projectId: item.projectId,
    folderId: item.folderId,
    updateTimestamp: item.updateTimestamp,
    text: text?.slice(offset, end) ?? null,
    offset,
    totalLength: text?.length ?? 0,
    // where the next call starts, null once the whole text was returned
    nextOffset: text !== null && end < text.length ? end : null,
  })
}
