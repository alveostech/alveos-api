import type { McpServer } from "@modelcontextprotocol/server"
import { z } from "zod"
import { OAUTH_SCOPE } from "$types/oauth"
import { USER_ROLE } from "$types/roles"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import { requireRole } from "$utils/auth/securityHook"
import { getOrganization } from "$domains/organizations/getOrganization"
import { getOrganizationSummary } from "$domains/organizations/getOrganizationSummary"
import { SORTER_ENUM as ORGANIZATION_USERS_SORTER_ENUM, listOrganizationUsers } from "$domains/organizations/listOrganizationUsers"
import { inviteOrganizationUser } from "$domains/organizations/inviteOrganizationUser"
import { updateOrganizationUser } from "$domains/organizations/updateOrganizationUser"
import { setOrganizationUserDepartments } from "$domains/organizations/setOrganizationUserDepartments"
import { removeOrganizationUser } from "$domains/organizations/removeOrganizationUser"
import { resendOrganizationInvite } from "$domains/organizations/resendOrganizationInvite"
import type { McpContext } from "../context"
import { actionResult, jsonResult, registerSecuredTool } from "./registerScopedTool"
import { departmentIdInput, organizationIdInput, paginationInput, sorterInput, userIdInput } from "./inputs"

const organizationRoleInput = z.enum(ORGANIZATION_USER_ROLE).describe("ADMIN manages the organization, its members and departments; MEMBER only accesses it")

const departmentAssignmentsInput = z.array(z.strictObject({
  departmentId: departmentIdInput,
  role: z.enum(DEPARTMENT_USER_ROLE).describe("ADMIN manages the department and its members; MEMBER only accesses it"),
})).describe("Departments of the organization and the member's role in each, each department at most once")

// Each tool mirrors an `organizations` route: same `security`, same action
export const registerOrganizationsTools = (mcpServer: McpServer, ctx: McpContext) => {
  // #region Read

  registerSecuredTool(mcpServer, ctx, {
    name: "get_organization",
    title: "Get an organization",
    description: "Get an organization by id. Requires being a member of it.",
    scope: OAUTH_SCOPE.ORGANIZATIONS_READ,
    inputSchema: z.strictObject({ organizationId: organizationIdInput }),
    security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.STAFF_ACCOUNT),
    target: ({ organizationId }) => ({ targetOrganizationId: organizationId }),
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async({ organizationId }) => actionResult(await getOrganization(organizationId)))

  registerSecuredTool(mcpServer, ctx, {
    name: "get_organization_summary",
    title: "Get an organization's summary",
    description: "Get an organization's headline counts: members (blocked included), active admins, blocked members, departments. "
      + "Requires being an admin of the organization.",
    scope: OAUTH_SCOPE.ORGANIZATIONS_READ,
    inputSchema: z.strictObject({ organizationId: organizationIdInput }),
    security: requireRole(USER_ROLE.ORGANIZATION_ADMIN, USER_ROLE.STAFF_ACCOUNT),
    target: ({ organizationId }) => ({ targetOrganizationId: organizationId }),
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async({ organizationId }) => jsonResult(await getOrganizationSummary(organizationId)))

  registerSecuredTool(mcpServer, ctx, {
    name: "list_organization_users",
    title: "List an organization's members",
    description: "List the members of an organization, with their role, whether they're blocked in it, and their departments. "
      + "Members who haven't completed their account yet have `accountCompleted: false` (pending invite). Requires being a member of the organization.",
    scope: OAUTH_SCOPE.ORGANIZATIONS_READ,
    inputSchema: z.strictObject({ organizationId: organizationIdInput, ...paginationInput, sorter: sorterInput(ORGANIZATION_USERS_SORTER_ENUM) }),
    security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.STAFF_ACCOUNT),
    target: ({ organizationId }) => ({ targetOrganizationId: organizationId }),
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async({ organizationId, ...pagination }) => jsonResult(await listOrganizationUsers({ organizationId, ...pagination })))

  // #endregion

  // #region Write

  registerSecuredTool(mcpServer, ctx, {
    name: "invite_organization_user",
    title: "Invite someone to an organization",
    description: "Invite someone to an organization by email, on the user's behalf. Without an account, one is created and they get "
      + "an email to set their password (`INVITED`); with an account, they're added right away and notified (`ADDED`). "
      + "Requires being an admin of the organization. Confirm the email address with the user before calling it.",
    scope: OAUTH_SCOPE.ORGANIZATIONS_WRITE,
    inputSchema: z.strictObject({
      organizationId: organizationIdInput,
      name: z.string().trim().min(1).max(255).describe("Their name, used only if they have no account yet"),
      email: z.email().max(255).describe("Their email address"),
      role: organizationRoleInput,
      departments: departmentAssignmentsInput,
    }),
    security: requireRole(USER_ROLE.ORGANIZATION_ADMIN),
    target: ({ organizationId }) => ({ targetOrganizationId: organizationId }),
    // it emails someone outside the conversation
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  }, async({ organizationId, ...invite }) => actionResult(await inviteOrganizationUser({ inviterName: ctx.user.name, organizationId, ...invite })))

  registerSecuredTool(mcpServer, ctx, {
    name: "update_organization_user",
    title: "Change a member's role or block state",
    description: "Change a member's organization role and/or block them in the organization (a blocked member loses access to it "
      + "and its departments). The user can't change their own membership. Requires being an admin of the organization.",
    scope: OAUTH_SCOPE.ORGANIZATIONS_WRITE,
    inputSchema: z.strictObject({
      organizationId: organizationIdInput,
      userId: userIdInput,
      role: organizationRoleInput.optional(),
      blocked: z.boolean().optional().describe("true blocks the member in the organization, false unblocks them"),
    }),
    security: requireRole(USER_ROLE.ORGANIZATION_ADMIN),
    target: ({ organizationId }) => ({ targetOrganizationId: organizationId }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async({ organizationId, userId, role, blocked }) =>
    actionResult(await updateOrganizationUser({ actorId: ctx.user.id, organizationId, userId, role, blocked })))

  registerSecuredTool(mcpServer, ctx, {
    name: "set_organization_user_departments",
    title: "Set a member's departments",
    description: "Replace a member's department memberships (and their role in each) with the given list: departments left out "
      + "are removed. Requires being an admin of the organization.",
    scope: OAUTH_SCOPE.ORGANIZATIONS_WRITE,
    inputSchema: z.strictObject({ organizationId: organizationIdInput, userId: userIdInput, departments: departmentAssignmentsInput }),
    security: requireRole(USER_ROLE.ORGANIZATION_ADMIN),
    target: ({ organizationId }) => ({ targetOrganizationId: organizationId }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  }, async({ organizationId, userId, departments }) => actionResult(await setOrganizationUserDepartments({ organizationId, userId, departments })))

  registerSecuredTool(mcpServer, ctx, {
    name: "remove_organization_user",
    title: "Remove a member from an organization",
    description: "Remove a member from an organization, with all their department memberships; removing a pending invite also "
      + "deletes the never-completed account if it's in no other organization. The user can't remove themselves. "
      + "Requires being an admin of the organization. Confirm with the user before calling it.",
    scope: OAUTH_SCOPE.ORGANIZATIONS_WRITE,
    inputSchema: z.strictObject({ organizationId: organizationIdInput, userId: userIdInput }),
    security: requireRole(USER_ROLE.ORGANIZATION_ADMIN),
    target: ({ organizationId }) => ({ targetOrganizationId: organizationId }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  }, async({ organizationId, userId }) => actionResult(await removeOrganizationUser({ actorId: ctx.user.id, organizationId, userId })))

  registerSecuredTool(mcpServer, ctx, {
    name: "resend_organization_invite",
    title: "Resend an invite",
    description: "Email a pending member (`accountCompleted: false`) a new invite link, on the user's behalf; the previous link "
      + "stops working. Requires being an admin of the organization.",
    scope: OAUTH_SCOPE.ORGANIZATIONS_WRITE,
    inputSchema: z.strictObject({ organizationId: organizationIdInput, userId: userIdInput }),
    security: requireRole(USER_ROLE.ORGANIZATION_ADMIN),
    target: ({ organizationId }) => ({ targetOrganizationId: organizationId }),
    // it emails someone outside the conversation
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  }, async({ organizationId, userId }) => actionResult(await resendOrganizationInvite({ inviterName: ctx.user.name, organizationId, userId })))

  // #endregion
}
