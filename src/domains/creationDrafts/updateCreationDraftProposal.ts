import { findDraft, toCreationDraft } from "./drafts"
import { normalizeOrganizationProposal, normalizeProjectProposal } from "./proposals"
import { creationDraftSchema, organizationProposalSchema, projectProposalSchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import type { UserSchema } from "$schemas/UsersTable"
import { JsonSchemaFastifyInstance } from "$types"
import { CREATION_DRAFT_KIND, type OrganizationProposal, type ProjectProposal } from "$types/creationDrafts"
import { fail, ok } from "$utils/actionResult"
import { requireAuth } from "$utils/auth/securityHook"
import service from "$utils/service"

const creationDraftsService = service("creationDrafts")

/** The proposal as the person edited it in the app: the model starts from it on the next message. */
export const updateCreationDraftProposal = async({ user, draftId, organizationProposal, projectProposal }: {
  user: UserSchema | null
  draftId: number
  organizationProposal?: OrganizationProposal
  projectProposal?: ProjectProposal
}) => {
  const found = await findDraft(user, draftId)
  if (found.error) {
    return fail(found.error.status, found.error.message)
  }
  const draft = found.data
  if (draft.kind === CREATION_DRAFT_KIND.ISSUE) {
    // the form holds the person's edits; the issue is created from it
    return fail(400, "An issue draft's proposal can't be edited")
  }
  const proposal = draft.kind === CREATION_DRAFT_KIND.ORGANIZATION
    ? organizationProposal && normalizeOrganizationProposal(organizationProposal)
    : projectProposal && await normalizeProjectProposal(projectProposal, draft.organizationId ?? 0)
  if (!proposal) {
    return fail(400, draft.kind === CREATION_DRAFT_KIND.ORGANIZATION ? "An organization draft takes an organizationProposal" : "A project draft takes a projectProposal")
  }
  await creationDraftsService.update(draftId, { proposal })
  return ok(await toCreationDraft({ ...draft, proposal }))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/proposal/update",
    // the person's own draft only: checked by findDraft
    config: { security: requireAuth() },
    schema: {
      tags: ["creationDrafts"],
      operationId: "updateCreationDraftProposal",
      summary: "Save the proposal as the person edited it (the one matching the draft's kind)",
      body: {
        type: "object",
        properties: {
          draftId: { type: "number" },
          organizationProposal: organizationProposalSchema,
          projectProposal: projectProposalSchema,
        },
        required: ["draftId"],
        additionalProperties: false,
      },
      response: { 200: creationDraftSchema, 400: messageSchema, 404: messageSchema, 409: messageSchema },
    },
    handler: async(req, reply) => {
      const result = await updateCreationDraftProposal({ user: req.user, ...req.body })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
