import type { McpServer } from "@modelcontextprotocol/server"
import { z } from "zod"
import { OAUTH_SCOPE } from "$types/oauth"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { semanticSearchKnowledge } from "$domains/knowledge/semanticSearchKnowledge"
import { MAX_READ_CHARS, readKnowledgeItem } from "$domains/knowledge/readKnowledgeItem"
import type { McpContext } from "../context"
import { actionResult, jsonResult, registerSecuredTool } from "./registerScopedTool"
import { organizationIdInput, paginationInput } from "./inputs"

// each result carries up to 3 passages of ~2000 characters: a smaller default page keeps the answer readable
const DEFAULT_SEARCH_RESULTS = 5

// search_knowledge mirrors the semanticSearchKnowledge route; read_knowledge_item has no route of its own
// (the explorer opens articles and downloads documents): its logic lives in $domains/knowledge/readKnowledgeItem
export const registerKnowledgeTools = (mcpServer: McpServer, ctx: McpContext) => {
  registerSecuredTool(mcpServer, ctx, {
    name: "search_knowledge",
    title: "Search the knowledge base",
    description: "Search the knowledge base of an organization: its own space and every department space the user can read. "
      + "Matches by meaning (articles and uploaded documents, split into indexed passages) and by exact words "
      + "(titles, article contents, website URLs), best matches first. Each result comes with its best matching passages, "
      + "under the headings they sit in: quote them to answer. Items still being indexed (just created or edited) may be missing. "
      + "Requires being a member of the organization.",
    scope: OAUTH_SCOPE.KNOWLEDGE_READ,
    inputSchema: z.strictObject({
      organizationId: organizationIdInput,
      query: z.string().trim().min(1).max(1000).describe("What to look for: a question or a few words"),
      ...paginationInput,
    }),
    security: requireRole(USER_ROLE.ORGANIZATION_MEMBER),
    target: ({ organizationId }) => ({ targetOrganizationId: organizationId }),
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async({ organizationId, query, page, nItems = DEFAULT_SEARCH_RESULTS }) => {
    const { items, pagination } = await semanticSearchKnowledge({ userId: ctx.user.id, organizationId, q: query, page, nItems })
    return jsonResult({
      results: items.map(item => ({
        id: item.id,
        type: item.type,
        title: item.title,
        // WEBSITE only
        url: item.url,
        // both null: the organization's own space
        departmentId: item.departmentId,
        projectId: item.projectId,
        folderId: item.folderId,
        updateTimestamp: item.updateTimestamp,
        score: Math.round(item.score * 1000) / 1000,
        passages: item.snippets,
      })),
      pagination,
    })
  })

  registerSecuredTool(mcpServer, ctx, {
    name: "read_knowledge_item",
    title: "Read a knowledge item",
    description: "Read the full text of a knowledge item (e.g. one found with `search_knowledge`): an article's Markdown, "
      + `or the text extracted from an uploaded document (PDF, Word, text). Long texts come ${MAX_READ_CHARS} characters at a time: `
      + "call again with `offset: nextOffset` until `nextOffset` is null. Websites only give their URL, their page isn't read. "
      + "Requires being able to read the item's space: the organization's, or a department the user belongs to.",
    scope: OAUTH_SCOPE.KNOWLEDGE_READ,
    inputSchema: z.strictObject({
      organizationId: organizationIdInput,
      itemId: z.number().int().describe("The knowledge item's id"),
      offset: z.number().int().min(0).optional().describe("Where to start reading, in characters (default 0): the previous call's `nextOffset`"),
    }),
    security: requireRole(USER_ROLE.ORGANIZATION_MEMBER),
    target: ({ organizationId }) => ({ targetOrganizationId: organizationId }),
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async({ organizationId, itemId, offset }) =>
    actionResult(await readKnowledgeItem({ userId: ctx.user.id, organizationId, itemId, offset })))
}
