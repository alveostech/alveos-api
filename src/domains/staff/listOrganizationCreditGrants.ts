import { paginationSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const creditGrantsService = service("creditGrants")

/** A page of an organization's top-ups, newest first. */
export const listOrganizationCreditGrants = async({ organizationId, page, nItems }: { organizationId: number, page?: number, nItems?: number }) => {
  const { items, pagination } = await creditGrantsService.paginatedList(
    { where: { organizationId }, page, nItems, orderBy: ["-creationTimestamp", "-id"] },
    { with: { author: { columns: { id: true, name: true } } } },
  )
  return {
    items: items.map(grant => ({
      id: grant.id,
      credits: grant.credits,
      reason: grant.reason,
      author: grant.author ?? null,
      creationTimestamp: grant.creationTimestamp.toISOString(),
    })),
    pagination,
  }
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/credits/grants/list",
    config: { security: requireRole(USER_ROLE.STAFF_ACCOUNT) },
    schema: {
      tags: ["staff"],
      operationId: "listOrganizationCreditGrants",
      summary: "Get an organization's credit top-ups, newest first",
      body: {
        type: "object",
        properties: {
          organizationId: { type: "number" },
          page: { type: "number", minimum: 1 },
          nItems: { type: "number", minimum: 1, maximum: 100 },
        },
        required: ["organizationId"],
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "number" },
                  credits: { type: "number" },
                  reason: { type: "string" },
                  author: {
                    anyOf: [
                      { type: "object", properties: { id: { type: "number" }, name: { type: "string" } }, required: ["id", "name"], additionalProperties: false },
                      { type: "null" },
                    ],
                  },
                  creationTimestamp: { type: "string", format: "date-time" },
                },
                required: ["id", "credits", "reason", "author", "creationTimestamp"],
                additionalProperties: false,
              },
            },
            pagination: paginationSchema,
          },
          required: ["items", "pagination"],
          additionalProperties: false,
        },
      },
    },
    handler: async(req, reply) => reply.send(await listOrganizationCreditGrants(req.body)),
  })
}
