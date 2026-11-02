import { publishedItemsWhere, toKnowledgeItem, withAuthor } from "./items"
import service from "$utils/service"
import { findNearestChunks, type ChunkMatch } from "$utils/knowledgeIndex/search"

const knowledgeItemsService = service("knowledgeItems")

const MAX_SNIPPETS_PER_ITEM = 3

export type Snippet = Pick<ChunkMatch, "headingPath" | "text">

export type ItemMatch = { score: number, snippets: Snippet[] }

/** Relational `where` matching the rows of the organization's space and of the given departments' spaces. */
export const readableSpacesWhere = (organizationId: number, departmentIds: number[]) => ({
  organizationId,
  departmentId: { OR: [{ isNull: true as const }, { in: departmentIds }] },
})

/** Per item: its best passage's score (`chunks` come best first) and its best passages. */
export const groupChunkMatches = (chunks: ChunkMatch[]) => {
  const matches = new Map<number, ItemMatch>()
  for (const { itemId, headingPath, text, score } of chunks) {
    const match = matches.get(itemId) ?? { score, snippets: [] }
    if (match.snippets.length < MAX_SNIPPETS_PER_ITEM) {
      match.snippets.push({ headingPath, text })
    }
    matches.set(itemId, match)
  }
  return matches
}

/**
 * The matched items in the `knowledgeItemSearchResultSchema` shape, best first. Loaded again within the
 * readable spaces and listed items: the chunks' copy of the space is only a filter.
 */
export const loadMatchedItems = async(matches: Map<number, ItemMatch>, readableSpaces: ReturnType<typeof readableSpacesWhere>) => {
  if (matches.size === 0) {
    return []
  }
  const items = await knowledgeItemsService.list({
    where: { ...readableSpaces, ...publishedItemsWhere, id: { in: [...matches.keys()] } },
    with: withAuthor,
  })
  return items
    .map(item => ({ ...toKnowledgeItem(item), ...matches.get(item.id) ?? { score: 0, snippets: [] } }))
    .sort((a, b) => b.score - a.score)
}

/**
 * The published knowledge item closest to `vector` (e.g. a group of issues) among the readable spaces,
 * `null` if none is close enough to cover it, or if the search fails.
 */
export const closestKnowledgeItem = async({ vector, organizationId, departmentIds }: { vector: number[], organizationId: number, departmentIds: number[] }) => {
  const chunks = await findNearestChunks({ vector, organizationId, departmentIds }).catch(() => [])
  const [item] = await loadMatchedItems(groupChunkMatches(chunks), readableSpacesWhere(organizationId, departmentIds))
  return item ?? null
}
