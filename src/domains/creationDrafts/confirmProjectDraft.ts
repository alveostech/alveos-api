import { requestContext } from "@fastify/request-context"
import { and, eq } from "drizzle-orm"
import { findDraft, projectDraftSecurity } from "./drafts"
import { normalizeProjectProposal } from "./proposals"
import { projectProposalSchema } from "./schema"
import { writeDraftSummary } from "./summary"
import { draftFilesToKnowledge } from "./toKnowledge"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { createProject } from "$domains/projects/createProject"
import { projectSummarySchema } from "$domains/projects/schema"
import { creationDraftsTable } from "$schemas"
import type { UserSchema } from "$schemas/UsersTable"
import { JsonSchemaFastifyInstance } from "$types"
import { CREATION_DRAFT_KIND, CREATION_DRAFT_STATUS, type ProjectProposal } from "$types/creationDrafts"
import { PROJECT_USER_ROLE } from "$types/projects"
import { fail, ok } from "$utils/actionResult"
import { isAuthorized, requireAuth } from "$utils/auth/securityHook"
import { db } from "$utils/drizzle/transaction"
import { DEFAULT_LOCALE, type Locale } from "$utils/i18n"
import service from "$utils/service"

const creationDraftsService = service("creationDrafts")

/**
 * Creates the project of an OPEN project draft with `proposal` as the person last edited it, through
 * createProject (its rules: the lead department's admins are its admins, at least one admin). The creator must
 * be an admin of the lead department too, as for createProject. Then its summary article and the draft's
 * files go to the project's knowledge space.
 */
export const confirmProjectDraft = async({ user, draftId, proposal: rawProposal, locale }: {
  user: UserSchema | null
  draftId: number
  proposal: ProjectProposal
  locale: Locale
}) => {
  const found = await findDraft(user, draftId)
  if (found.error) {
    return fail(found.error.status, found.error.message)
  }
  const draft = found.data
  if (!user || draft.kind !== CREATION_DRAFT_KIND.PROJECT || !draft.organizationId) {
    return fail(404, `Draft ${draftId} not found`)
  }
  const proposal = await normalizeProjectProposal(rawProposal, draft.organizationId)
  if (!proposal.name || !proposal.leadDepartmentId) {
    return fail(400, "The project needs a name and a lead department")
  }
  if (!await isAuthorized(user, projectDraftSecurity, { targetDepartmentId: proposal.leadDepartmentId })) {
    return fail(403, "Only an admin of the lead department can create the project")
  }

  // first, so confirming twice creates one project
  const [confirmed] = await db().update(creationDraftsTable)
    .set({ status: CREATION_DRAFT_STATUS.CONFIRMED, proposal })
    .where(and(eq(creationDraftsTable.id, draftId), eq(creationDraftsTable.status, CREATION_DRAFT_STATUS.OPEN)))
    .returning({ id: creationDraftsTable.id })
  if (!confirmed) {
    return fail(409, "The draft was already confirmed")
  }
  const members = proposal.members.some(({ userId }) => userId === user.id)
    ? proposal.members
    : [...proposal.members, { userId: user.id, role: PROJECT_USER_ROLE.ADMIN }]
  const created = await createProject({
    leadDepartmentId: proposal.leadDepartmentId,
    userId: user.id,
    name: proposal.name,
    description: proposal.description,
    startDate: proposal.startDate,
    endDate: proposal.endDate,
    members: members.map(({ userId, role }) => ({ userId, role: role === "ADMIN" ? PROJECT_USER_ROLE.ADMIN : PROJECT_USER_ROLE.MEMBER })),
  })
  if (created.error) {
    // nothing was created: the draft can be confirmed again once fixed
    await creationDraftsService.update(draftId, { status: CREATION_DRAFT_STATUS.OPEN })
    return fail(created.error.status, created.error.message)
  }

  const space = { organizationId: draft.organizationId, departmentId: null, projectId: created.data.id }
  const summaryArticleId = await writeDraftSummary({ draft: { ...draft, proposal }, space, author: user, name: proposal.name, locale })
  const documents = await draftFilesToKnowledge({ draftId, space, authorId: user.id })

  return ok({ project: created.data, documents, summaryArticleId })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/projects/confirm",
    // the person's own draft, and an admin of the lead department: checked by confirmProjectDraft
    config: { security: requireAuth() },
    schema: {
      tags: ["creationDrafts"],
      operationId: "confirmProjectDraft",
      summary: "Create the project of a draft, with its files and a summary in its knowledge space",
      body: {
        type: "object",
        properties: {
          draftId: { type: "number" },
          proposal: projectProposalSchema,
        },
        required: ["draftId", "proposal"],
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            project: projectSummarySchema,
            documents: { type: "number" },
            // null when the language model couldn't write it
            summaryArticleId: { type: ["number", "null"] },
          },
          required: ["project", "documents", "summaryArticleId"],
        },
        400: messageSchema,
        403: messageSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await confirmProjectDraft({ user: req.user, ...req.body, locale: requestContext.get("locale") ?? DEFAULT_LOCALE })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
