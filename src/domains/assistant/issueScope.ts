import { offTriage } from "$domains/issues/fields"
import { issuesTable } from "$schemas/IssuesTable"
import { issueInReachOf, issueVisibleTo } from "$utils/auth/issueVisibility"
import { isOrganizationAdmin } from "$utils/auth/securityHook"

/**
 * The issues of the organization the person can look at from Alvy, as All issues shows them
 * (listOrganizationIssues): off triage; an organization admin sees every department's, anyone else those
 * in their reach (their departments and projects) or shared with them. A `where` to spread into a listing.
 */
export const assistantIssueScope = async(userId: number, organizationId: number) => {
  const isAdmin = await isOrganizationAdmin(userId, organizationId)
  return {
    department: { organizationId },
    RAW: (table: unknown) => offTriage(table as typeof issuesTable),
    AND: isAdmin ? [] : [issueVisibleTo(userId), { OR: [issueInReachOf(userId), { shares: { userId } }] }],
  }
}
