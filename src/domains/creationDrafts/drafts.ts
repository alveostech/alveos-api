import { CREATION_DRAFT_FILE_COLUMNS } from "./files"
import type { CreationDraftSchema } from "$schemas/CreationDraftsTable"
import type { UserSchema } from "$schemas/UsersTable"
import { CREATION_DRAFT_KIND, CREATION_DRAFT_STATUS, type IssueProposal, type OrganizationProposal, type ProjectProposal } from "$types/creationDrafts"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { isAuthorized, requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"

const creationDraftsService = service("creationDrafts")
const creationDraftFilesService = service("creationDraftFiles")

// the person's messages in one draft: past it, they create it with what's there or start again
export const MAX_DRAFT_MESSAGES = 30

/** Who can work on a project draft: an admin of its department, as for createProject. */
export const projectDraftSecurity = requireRole(USER_ROLE.DEPARTMENT_ADMIN)

/** Who can work on an issue draft: whoever can create issues in its department, as for createIssue. */
export const issueDraftSecurity = requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN)

const DEPARTMENT_SECURITY = {
  [CREATION_DRAFT_KIND.PROJECT]: projectDraftSecurity,
  [CREATION_DRAFT_KIND.ISSUE]: issueDraftSecurity,
}

/**
 * The person's own draft (404 for anyone else's), still OPEN unless `confirmed` is allowed (409). A project
 * or an issue draft also needs its creator to still hold the role its department asks for.
 */
export const findDraft = async(user: UserSchema | null, draftId: number, { allowConfirmed = false } = {}) => {
  const draft = await creationDraftsService.get(draftId)
  if (!user || !draft || draft.creatorId !== user.id) {
    return fail(404, `Draft ${draftId} not found`)
  }
  if (draft.kind !== CREATION_DRAFT_KIND.ORGANIZATION
    && !(draft.departmentId && await isAuthorized(user, DEPARTMENT_SECURITY[draft.kind], { targetDepartmentId: draft.departmentId }))) {
    return fail(404, `Draft ${draftId} not found`)
  }
  if (!allowConfirmed && draft.status !== CREATION_DRAFT_STATUS.OPEN) {
    return fail(409, "The draft was already confirmed")
  }
  return ok(draft)
}

/** What still has to be known before the draft can be created. */
export const missingFields = ({ kind, proposal }: Pick<CreationDraftSchema, "kind" | "proposal">) => {
  if (kind === CREATION_DRAFT_KIND.ORGANIZATION) {
    const organization = proposal as OrganizationProposal | null
    return organization?.name?.trim() ? [] : ["name"]
  }
  if (kind === CREATION_DRAFT_KIND.ISSUE) {
    const issue = proposal as IssueProposal | null
    return issue?.title?.trim() ? [] : ["title"]
  }
  const project = proposal as ProjectProposal | null
  return [
    ...project?.name?.trim() ? [] : ["name"],
    ...project?.leadDepartmentId ? [] : ["leadDepartmentId"],
  ]
}

/** The draft as the API returns it, with its uploaded (or uploading) files. */
export const toCreationDraft = async(draft: CreationDraftSchema) => {
  const files = await creationDraftFilesService.list({ where: { draftId: draft.id }, columns: CREATION_DRAFT_FILE_COLUMNS, orderBy: { id: "asc" } })
  // the proposal goes in the property of the draft's kind, null in the others
  const proposalOf = (kind: CREATION_DRAFT_KIND) => (draft.kind === kind ? draft.proposal : null)
  const organization = proposalOf(CREATION_DRAFT_KIND.ORGANIZATION) as OrganizationProposal | null
  return {
    id: draft.id,
    kind: draft.kind,
    status: draft.status,
    organizationId: draft.organizationId,
    departmentId: draft.departmentId,
    messages: draft.messages,
    // a proposal saved before projects could be completed has none: still going on
    organizationProposal: organization && { ...organization, projects: organization.projects.map(project => ({ ...project, completed: (project as { completed?: boolean }).completed ?? false })) },
    projectProposal: proposalOf(CREATION_DRAFT_KIND.PROJECT) as ProjectProposal | null,
    issueProposal: proposalOf(CREATION_DRAFT_KIND.ISSUE) as IssueProposal | null,
    missing: missingFields(draft),
    files,
  }
}
