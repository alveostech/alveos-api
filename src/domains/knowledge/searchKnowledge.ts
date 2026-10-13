import { knowledgeFolderSchema, knowledgeItemSchema } from "./schema"
import { ITEMS_SORTER_ENUM, listedItemsWhere, toKnowledgeItem, withAuthor } from "./items"
import { readableDepartmentIds } from "./space"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"

const knowledgeFoldersService = service("knowledgeFolders")
const knowledgeItemsService = service("knowledgeItems")

// matching folders come back whole (shown above the items), capped to keep the response small
const MAX_FOLDER_RESULTS = 50

const messageSchema = {
  type: "object",
  properties: {
    message: { type: "string" },
  },
  required: ["message"],
  additionalProperties: false,
} as const

/** An ILIKE pattern matching `query` anywhere, with its own `%`, `_` and `\` taken literally. */
const containsPattern = (query: string) => `%${query.replace(/[\\%_]/g, "\\$&")}%`

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/search",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER) },
    schema: {
      tags: ["knowledge"],
      operationId: "searchKnowledge",
      summary: "Search folder names, item titles, article contents and website URLs across every knowledge space the user reads in an organization",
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
          // at least one non-whitespace character
          q: { type: "string", maxLength: 255, pattern: "\\S" },
          page: { type: "number" },
          nItems: { type: "number" },
          sorter: { type: "string", enum: ITEMS_SORTER_ENUM },
        },
        required: ["handler", "q"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            folders: { type: "array", items: knowledgeFolderSchema },
            items: { type: "array", items: knowledgeItemSchema },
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

      const { targetOrganizationId: organizationId } = req.body.handler
      const { page, nItems, sorter } = req.body
      const pattern = containsPattern(req.body.q.trim())

      // the organization's space and every readable department's, computed here — never taken from the client
      const departmentIds = await readableDepartmentIds(req.user.id, organizationId)
      const readableSpaces = {
        organizationId,
        departmentId: { OR: [{ isNull: true as const }, { in: departmentIds }] },
      }

      const folders = await knowledgeFoldersService.list({
        where: { ...readableSpaces, name: { ilike: pattern } },
        orderBy: { name: "asc" },
        limit: MAX_FOLDER_RESULTS,
      })

      const { items, pagination } = await knowledgeItemsService.paginatedList(
        {
          where: {
            ...readableSpaces,
            ...listedItemsWhere,
            // an item matches on its title, an article on its content too, a website on its URL
            // (under AND: listedItemsWhere already takes the OR key)
            AND: [{ OR: [{ title: { ilike: pattern } }, { content: { ilike: pattern } }, { url: { ilike: pattern } }] }],
          },
          page,
          nItems,
          orderBy: sorter ? [sorter] : undefined,
        },
        { with: withAuthor },
      )

      return reply.send({ folders, items: items.map(toKnowledgeItem), pagination })
    },
  })
}
