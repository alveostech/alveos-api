import { toCreationDraft } from "./drafts"
import { creationDraftSchema } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import { CREATION_DRAFT_KIND, CREATION_DRAFT_STATUS } from "$types/creationDrafts"
import { requireAuth } from "$utils/auth/securityHook"
import service from "$utils/service"

const creationDraftsService = service("creationDrafts")

/** The person's organization draft still OPEN, picked up where they left it, or a new one. Shared by the route and tests. */
export const createOrganizationDraft = async({ userId }: { userId: number }) => {
  const [open] = await creationDraftsService.list({
    where: { creatorId: userId, kind: CREATION_DRAFT_KIND.ORGANIZATION, status: CREATION_DRAFT_STATUS.OPEN },
    limit: 1,
  })
  return toCreationDraft(open ?? await creationDraftsService.insert({ kind: CREATION_DRAFT_KIND.ORGANIZATION, creatorId: userId }))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/organizations/create",
    // anyone signed in can create an organization
    config: { security: requireAuth() },
    schema: {
      tags: ["creationDrafts"],
      operationId: "createOrganizationDraft",
      summary: "Start creating an organization from files and a conversation, or pick up the one being created",
      body: { type: "object", properties: {}, additionalProperties: false },
      response: { 200: creationDraftSchema },
    },
    handler: async(req, reply) => {
      return reply.send(await createOrganizationDraft({ userId: req.user?.id ?? 0 }))
    },
  })
}
