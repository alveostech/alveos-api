import { knowledgeFolderSchema, knowledgeItemSearchResultSchema } from "./schema"
import { ITEMS_SORTER_ENUM, listedItemsWhere, toKnowledgeItem, withAuthor } from "./items"
import { readableDepartmentIds } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"
import { containsPattern } from "$utils/drizzle/filters"
import { findNearestChunks, type ChunkMatch } from "$utils/knowledgeIndex/search"

const knowledgeFoldersService = service("knowledgeFolders")
const knowledgeItemsService = service("knowledgeItems")

// matching folders come back whole (shown above the items), capped to keep the response small
const MAX_FOLDER_RESULTS = 50
// keyword matches looked at, on top of the semantic ones
const MAX_KEYWORD_MATCHES = 200
// added to the score of an item that also contains the exact words, so codes and names rank high (default, to tune)
const KEYWORD_BOOST = 0.3
const MAX_SNIPPETS_PER_ITEM = 3
const DEFAULT_N_ITEMS = 10

type Sorter = (typeof ITEMS_SORTER_ENUM)[number]

type Snippet = Pick<ChunkMatch, "headingPath" | "text">

/**
 * Hybrid search across every knowledge space the user reads in an organization: folders by name, and
 * items by meaning (their indexed passages) plus by exact words (title, article content, website URL).
 * An item's score is its best passage's similarity, plus a boost when the words match too; items come
 * by relevance unless a `sorter` is given. If the query can't be embedded, it falls back to the words.
 */
export const semanticSearchKnowledge = async({ userId, organizationId, q, page = 1, nItems = DEFAULT_N_ITEMS, sorter }: {
  userId: number
  organizationId: number
  q: string
  page?: number
  nItems?: number
  sorter?: Sorter
}) => {
  const query = q.trim()
  const pattern = containsPattern(query)

  // the organization's space and every readable department's, computed here — never taken from the client
  const departmentIds = await readableDepartmentIds(userId, organizationId)
  const readableSpaces = {
    organizationId,
    departmentId: { OR: [{ isNull: true as const }, { in: departmentIds }] },
  }

  const folders = await knowledgeFoldersService.list({
    where: { ...readableSpaces, name: { ilike: pattern } },
    orderBy: { name: "asc" },
    limit: MAX_FOLDER_RESULTS,
  })

  const chunkMatches = await findNearestChunks({ query, organizationId, departmentIds }).catch((error: unknown) => {
    console.error("Semantic knowledge search failed, keyword results only", error)
    return []
  })
  const keywordMatches = await knowledgeItemsService.list({
    where: {
      ...readableSpaces,
      ...listedItemsWhere,
      AND: [{ OR: [{ title: { ilike: pattern } }, { content: { ilike: pattern } }, { url: { ilike: pattern } }] }],
    },
    columns: { id: true },
    limit: MAX_KEYWORD_MATCHES,
  })

  // per item: its best passage's score (chunks come best first) and its best passages
  const matches = new Map<number, { score: number, snippets: Snippet[] }>()
  for (const { itemId, headingPath, text, score } of chunkMatches) {
    const match = matches.get(itemId) ?? { score, snippets: [] }
    if (match.snippets.length < MAX_SNIPPETS_PER_ITEM) {
      match.snippets.push({ headingPath, text })
    }
    matches.set(itemId, match)
  }
  for (const { id } of keywordMatches) {
    const match = matches.get(id) ?? { score: 0, snippets: [] }
    matches.set(id, { ...match, score: match.score + KEYWORD_BOOST })
  }

  // loaded again within the readable spaces and listed items: the chunks' copy of the space is only a filter
  const items = (await knowledgeItemsService.list({
    where: { ...readableSpaces, ...listedItemsWhere, id: { in: [...matches.keys()] } },
    with: withAuthor,
  })).map(item => ({ ...toKnowledgeItem(item), ...matches.get(item.id) ?? { score: 0, snippets: [] } }))

  const compare = sorter ? compareBy(sorter) : (a: typeof items[number], b: typeof items[number]) => b.score - a.score
  items.sort(compare)

  const totalItems = items.length
  const totalPages = Math.max(1, Math.ceil(totalItems / nItems))
  const normalizedPage = Math.max(1, Math.min(page, totalPages))
  return {
    folders,
    items: items.slice((normalizedPage - 1) * nItems, normalizedPage * nItems),
    pagination: { page: normalizedPage, totalPages, totalItems, nItems },
  }
}

/** The same orders as the listings' sorters, on the loaded rows. */
const compareBy = (sorter: Sorter) => {
  const descending = sorter.startsWith("-")
  const field = (descending ? sorter.slice(1) : sorter) as "title" | "type" | "updateTimestamp"
  return (a: { title: string, type: string, updateTimestamp: Date }, b: typeof a) => {
    const order = field === "updateTimestamp"
      ? a.updateTimestamp.getTime() - b.updateTimestamp.getTime()
      : a[field].localeCompare(b[field])
    return descending ? -order : order
  }
}

const messageSchema = {
  type: "object",
  properties: {
    message: { type: "string" },
  },
  required: ["message"],
  additionalProperties: false,
} as const

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/semantic-search",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER) },
    schema: {
      tags: ["knowledge"],
      operationId: "semanticSearchKnowledge",
      summary: "Search across every knowledge space the user reads in an organization by meaning and by words, best matches first, with the matching passages",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: {
              targetOrganizationId: { type: "number" },
            },
            required: ["targetOrganizationId"],
          },
          // at least one non-whitespace character; a question can be longer than a keyword search
          q: { type: "string", maxLength: 1000, pattern: "\\S" },
          page: { type: "number" },
          nItems: { type: "number" },
          // without it, by relevance
          sorter: { type: "string", enum: ITEMS_SORTER_ENUM },
        },
        required: ["handler", "q"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            folders: { type: "array", items: knowledgeFolderSchema },
            items: { type: "array", items: knowledgeItemSearchResultSchema },
            pagination: {
              type: "object",
              properties: {
                page: { type: "number" },
                totalPages: { type: "number" },
                totalItems: { type: "number" },
                nItems: { type: "number" },
              },
              required: ["page", "totalPages", "totalItems", "nItems"],
            },
          },
          required: ["folders", "items", "pagination"],
        },
        401: messageSchema,
      },
    },
    handler: async(req, reply) => {
      if (!req.user) {
        return reply.status(401).send({ message: "Unauthorized" })
      }

      const { page, nItems, sorter, q } = req.body
      const result = await semanticSearchKnowledge({
        userId: req.user.id,
        organizationId: req.body.handler.targetOrganizationId,
        q,
        page,
        nItems,
        sorter,
      })

      return reply.send(result)
    },
  })
}
