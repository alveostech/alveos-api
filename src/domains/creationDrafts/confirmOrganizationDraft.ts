import { requestContext } from "@fastify/request-context"
import { and, eq } from "drizzle-orm"
import { findDraft } from "./drafts"
import { normalizeOrganizationProposal } from "./proposals"
import { organizationProposalSchema } from "./schema"
import { writeDraftSummary } from "./summary"
import { draftFilesToKnowledge } from "./toKnowledge"
import { createDepartment } from "$domains/departments/createDepartment"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { inviteOrganizationUser } from "$domains/organizations/inviteOrganizationUser"
import { createProject } from "$domains/projects/createProject"
import { aiUsageTable, creationDraftsTable, transcriptionsTable } from "$schemas"
import type { UserSchema } from "$schemas/UsersTable"
import { JsonSchemaFastifyInstance } from "$types"
import { CREATION_DRAFT_KIND, CREATION_DRAFT_STATUS, type OrganizationProposal } from "$types/creationDrafts"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"
import { PROJECT_STATUS, PROJECT_USER_ROLE } from "$types/projects"
import { fail, ok } from "$utils/actionResult"
import { requireAuth } from "$utils/auth/securityHook"
import { db, transaction } from "$utils/drizzle/transaction"
import { DEFAULT_LOCALE, type Locale } from "$utils/i18n"
import service from "$utils/service"

const organizationsService = service("organizations")
const organizationUsersService = service("organizationUsers")
const projectsService = service("projects")

type InviteOutcome = { email: string, status: "INVITED" | "ADDED" | "FAILED" }

/**
 * Creates the organization of an OPEN organization draft, with `proposal` as the person last edited it:
 * the organization with its creator as admin, its departments (in one transaction, the draft CONFIRMED in it,
 * so confirming twice creates one), then the people ticked in `invite` (each invite on its own: a failed email
 * fails that one only), the projects (the creator an admin of each, finished ones COMPLETED), the summary article and the files, at the
 * root of its knowledge base. The draft's AI usage and transcriptions move to the organization.
 */
export const confirmOrganizationDraft = async({ user, draftId, proposal: rawProposal, invite, locale }: {
  user: UserSchema | null
  draftId: number
  proposal: OrganizationProposal
  invite: string[]
  locale: Locale
}) => {
  const found = await findDraft(user, draftId)
  if (found.error) {
    return fail(found.error.status, found.error.message)
  }
  if (!user || found.data.kind !== CREATION_DRAFT_KIND.ORGANIZATION) {
    return fail(404, `Draft ${draftId} not found`)
  }
  const proposal = normalizeOrganizationProposal(rawProposal)
  if (!proposal.name) {
    return fail(400, "The organization needs a name")
  }
  const name = proposal.name

  const created = await transaction(async() => {
    const [confirmed] = await db().update(creationDraftsTable)
      .set({ status: CREATION_DRAFT_STATUS.CONFIRMED, proposal })
      .where(and(eq(creationDraftsTable.id, draftId), eq(creationDraftsTable.status, CREATION_DRAFT_STATUS.OPEN)))
      .returning({ id: creationDraftsTable.id })
    if (!confirmed) {
      return null
    }
    const organization = await organizationsService.insert({ name })
    await organizationUsersService.insert({ organizationId: organization.id, userId: user.id, role: ORGANIZATION_USER_ROLE.ADMIN })
    const departments = new Map<string, number>()
    for (const department of proposal.departments) {
      const result = await createDepartment({ organizationId: organization.id, name: department.name })
      if (result.data) {
        departments.set(department.name, result.data.id)
      }
    }
    await db().update(creationDraftsTable).set({ organizationId: organization.id }).where(eq(creationDraftsTable.id, draftId))
    await db().update(aiUsageTable).set({ organizationId: organization.id }).where(eq(aiUsageTable.creationDraftId, draftId))
    await db().update(transcriptionsTable).set({ organizationId: organization.id }).where(eq(transcriptionsTable.creationDraftId, draftId))
    return { organizationId: organization.id, departments }
  })
  if (!created) {
    return fail(409, "The draft was already confirmed")
  }
  const { organizationId, departments } = created

  // only the people ticked, with an email: an invite each, as an admin would send it
  const ticked = new Set(invite.map(email => email.trim().toLowerCase()))
  const invites: InviteOutcome[] = []
  const userIds = new Map<string, number>([[user.email.toLowerCase(), user.id]])
  for (const person of proposal.people) {
    if (!person.email || !ticked.has(person.email) || userIds.has(person.email)) {
      continue
    }
    const departmentRole = person.role === "ADMIN" ? DEPARTMENT_USER_ROLE.ADMIN : DEPARTMENT_USER_ROLE.MEMBER
    const result = await inviteOrganizationUser({
      inviterName: user.name,
      organizationId,
      name: person.name || person.email,
      email: person.email,
      role: person.role === "ADMIN" ? ORGANIZATION_USER_ROLE.ADMIN : ORGANIZATION_USER_ROLE.MEMBER,
      departments: person.departments.flatMap(departmentName => {
        const departmentId = departments.get(departmentName)
        return departmentId ? [{ departmentId, role: departmentRole }] : []
      }),
    }).catch((error: unknown) => {
      console.error(`Invite of ${person.email} not sent`, error)
      return null
    })
    if (result?.data) {
      userIds.set(person.email, result.data.userId)
    }
    invites.push({ email: person.email, status: result?.data?.status ?? "FAILED" })
  }

  let projects = 0
  for (const project of proposal.projects) {
    const leadDepartmentId = project.leadDepartment ? departments.get(project.leadDepartment) : undefined
    if (!leadDepartmentId) {
      continue
    }
    const members = [
      { userId: user.id, role: PROJECT_USER_ROLE.ADMIN },
      ...project.members.flatMap(email => {
        const memberId = userIds.get(email)
        return memberId && memberId !== user.id ? [{ userId: memberId, role: PROJECT_USER_ROLE.MEMBER }] : []
      }),
    ]
    const { completed, ...fields } = project
    const result = await createProject({ leadDepartmentId, userId: user.id, ...fields, members })
    if (result.data) {
      // finished already: kept as history, never deleted like an archived one
      if (completed) {
        await projectsService.update(result.data.id, { status: PROJECT_STATUS.COMPLETED })
      }
      projects++
    }
  }

  const space = { organizationId, departmentId: null, projectId: null }
  // before the files move: it reads them from the draft
  const summaryArticleId = await writeDraftSummary({ draft: { ...found.data, proposal }, space, author: user, name, locale })
  const documents = await draftFilesToKnowledge({ draftId, space, authorId: user.id })

  return ok({ organizationId, invites, projects, documents, summaryArticleId })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/organizations/confirm",
    // the person's own draft only: checked by findDraft
    config: { security: requireAuth() },
    schema: {
      tags: ["creationDrafts"],
      operationId: "confirmOrganizationDraft",
      summary: "Create the organization of a draft: departments, invites for the people ticked, projects, files and a summary in its knowledge base",
      body: {
        type: "object",
        properties: {
          draftId: { type: "number" },
          proposal: organizationProposalSchema,
          // emails of proposed people to invite
          invite: { type: "array", items: { type: "string", maxLength: 255 }, maxItems: 200 },
        },
        required: ["draftId", "proposal", "invite"],
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            organizationId: { type: "number" },
            invites: {
              type: "array",
              items: {
                type: "object",
                properties: { email: { type: "string" }, status: { type: "string", enum: ["INVITED", "ADDED", "FAILED"] } },
                required: ["email", "status"],
              },
            },
            projects: { type: "number" },
            documents: { type: "number" },
            // null when the language model couldn't write it
            summaryArticleId: { type: ["number", "null"] },
          },
          required: ["organizationId", "invites", "projects", "documents", "summaryArticleId"],
        },
        400: messageSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const result = await confirmOrganizationDraft({ user: req.user, ...req.body, locale: requestContext.get("locale") ?? DEFAULT_LOCALE })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
