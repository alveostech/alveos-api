import { ISSUE_STATUS_KIND } from "$types/issues"
import { isDepartmentAdmin } from "$utils/auth/securityHook"

// the reason why a closed issue is reopened, kept on it as an internal note
export const REOPEN_REASON_SCHEMA = { type: "string", maxLength: 5000 } as const

export const reopenForbiddenError = "Only the assignee, the creator or an admin of the department can reopen a closed issue"
export const reopenReasonError = "Say why the issue is reopened: reopenReason is required"

/** Whether moving from a status of `from` kind to one of `to` kind reopens the issue: out of Done. */
export const isReopening = (from: ISSUE_STATUS_KIND, to: ISSUE_STATUS_KIND) =>
  from === ISSUE_STATUS_KIND.DONE && to !== ISSUE_STATUS_KIND.DONE

/**
 * Who can reopen a closed issue: its assignee, its creator, and the department's admins (organization
 * admins included). Moving it between the other statuses stays open to everyone who can edit it.
 */
export const canReopenIssue = async(actorId: number, issue: { assigneeId: number | null, creatorId: number | null }, departmentId: number) =>
  issue.assigneeId === actorId || issue.creatorId === actorId || await isDepartmentAdmin(actorId, departmentId)
