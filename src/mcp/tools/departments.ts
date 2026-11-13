import type { McpServer } from "@modelcontextprotocol/server"
import { z } from "zod"
import { OAUTH_SCOPE } from "$types/oauth"
import { USER_ROLE } from "$types/roles"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import { DEPARTMENT_TEMPLATE } from "$types/issues"
import { requireRole } from "$utils/auth/securityHook"
import { SORTER_ENUM as DEPARTMENTS_SORTER_ENUM, listOrganizationDepartments } from "$domains/departments/listOrganizationDepartments"
import { SORTER_ENUM as DEPARTMENT_USERS_SORTER_ENUM, listDepartmentUsers } from "$domains/departments/listDepartmentUsers"
import { getDepartment } from "$domains/departments/getDepartment"
import { createDepartment } from "$domains/departments/createDepartment"
import { updateDepartment } from "$domains/departments/updateDepartment"
import { deleteDepartment } from "$domains/departments/deleteDepartment"
import { archiveDepartment } from "$domains/departments/archiveDepartment"
import { restoreDepartment } from "$domains/departments/restoreDepartment"
import { addDepartmentUsers } from "$domains/departments/addDepartmentUsers"
import { updateDepartmentUser } from "$domains/departments/updateDepartmentUser"
import { removeDepartmentUser } from "$domains/departments/removeDepartmentUser"
import type { McpContext } from "../context"
import { actionResult, jsonResult, registerSecuredTool } from "./registerScopedTool"
import { departmentIdInput, organizationIdInput, paginationInput, sorterInput, userIdInput } from "./inputs"

const departmentRoleInput = z.enum(DEPARTMENT_USER_ROLE).describe("ADMIN manages the department and its members; MEMBER only accesses it")
const departmentNameInput = z.string().trim().min(1).max(255).describe("The department's name, unique within its organization")

// Each tool mirrors a `departments` route: same `security`, same action
export const registerDepartmentsTools = (mcpServer: McpServer, ctx: McpContext) => {
  // #region Read

  registerSecuredTool(mcpServer, ctx, {
    name: "list_organization_departments",
    title: "List an organization's departments",
    description: "List the departments of an organization, each with its member count and admins. "
      + "Both leave out members blocked in the organization, who have no access: `list_department_users` lists them too, "
      + "with `blocked: true`. Requires being an admin of the organization.",
    scope: OAUTH_SCOPE.DEPARTMENTS_READ,
    inputSchema: z.strictObject({ organizationId: organizationIdInput, ...paginationInput, sorter: sorterInput(DEPARTMENTS_SORTER_ENUM) }),
    security: requireRole(USER_ROLE.ORGANIZATION_ADMIN, USER_ROLE.STAFF_ACCOUNT),
    target: ({ organizationId }) => ({ targetOrganizationId: organizationId }),
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async({ organizationId, ...pagination }) => jsonResult(await listOrganizationDepartments({ organizationId, ...pagination })))

  registerSecuredTool(mcpServer, ctx, {
    name: "get_department",
    title: "Get a department",
    description: "Get a department by id. Requires being an admin of the department or of its organization.",
    scope: OAUTH_SCOPE.DEPARTMENTS_READ,
    inputSchema: z.strictObject({ departmentId: departmentIdInput }),
    security: requireRole(USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.STAFF_ACCOUNT),
    target: ({ departmentId }) => ({ targetDepartmentId: departmentId }),
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async({ departmentId }) => actionResult(await getDepartment(departmentId)))

  registerSecuredTool(mcpServer, ctx, {
    name: "list_department_users",
    title: "List a department's members",
    description: "List the members of a department, with their role in it and whether they're blocked in the organization. "
      + "Blocked members are included, unlike in `memberCount` of `list_organization_departments`. "
      + "Requires being an admin of the department or of its organization.",
    scope: OAUTH_SCOPE.DEPARTMENTS_READ,
    inputSchema: z.strictObject({ departmentId: departmentIdInput, ...paginationInput, sorter: sorterInput(DEPARTMENT_USERS_SORTER_ENUM) }),
    security: requireRole(USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.STAFF_ACCOUNT),
    target: ({ departmentId }) => ({ targetDepartmentId: departmentId }),
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async({ departmentId, ...pagination }) => jsonResult(await listDepartmentUsers({ departmentId, ...pagination })))

  // #endregion

  // #region Write

  registerSecuredTool(mcpServer, ctx, {
    name: "create_department",
    title: "Create a department",
    description: "Create a department in an organization, with its issue statuses and types seeded from a template (BLANK if omitted). Requires being an admin of the organization.",
    scope: OAUTH_SCOPE.DEPARTMENTS_WRITE,
    inputSchema: z.strictObject({
      organizationId: organizationIdInput,
      name: departmentNameInput,
      template: z.enum(DEPARTMENT_TEMPLATE).optional().describe("What the department's issue statuses and types start from"),
    }),
    security: requireRole(USER_ROLE.ORGANIZATION_ADMIN),
    target: ({ organizationId }) => ({ targetOrganizationId: organizationId }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  }, async({ organizationId, name, template }) => actionResult(await createDepartment({ organizationId, name, template })))

  registerSecuredTool(mcpServer, ctx, {
    name: "rename_department",
    title: "Rename a department",
    description: "Rename a department. Requires being an admin of the department or of its organization.",
    scope: OAUTH_SCOPE.DEPARTMENTS_WRITE,
    inputSchema: z.strictObject({ departmentId: departmentIdInput, name: departmentNameInput }),
    security: requireRole(USER_ROLE.DEPARTMENT_ADMIN),
    target: ({ departmentId }) => ({ targetDepartmentId: departmentId }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async({ departmentId, name }) => actionResult(await updateDepartment({ departmentId, name })))

  registerSecuredTool(mcpServer, ctx, {
    name: "archive_department",
    title: "Archive a department",
    description: "Archive a department of an organization: it leaves the listings and its issues become read-only, "
      + "until it's restored or deleted. Requires being an admin of the organization.",
    scope: OAUTH_SCOPE.DEPARTMENTS_WRITE,
    inputSchema: z.strictObject({ organizationId: organizationIdInput, departmentId: departmentIdInput }),
    security: requireRole(USER_ROLE.ORGANIZATION_ADMIN),
    target: ({ organizationId }) => ({ targetOrganizationId: organizationId }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async({ organizationId, departmentId }) => actionResult(await archiveDepartment({ organizationId, departmentId, actorId: ctx.user.id })))

  registerSecuredTool(mcpServer, ctx, {
    name: "restore_department",
    title: "Restore a department",
    description: "Restore an archived department: listed again, its issues editable. Requires being an admin of the organization.",
    scope: OAUTH_SCOPE.DEPARTMENTS_WRITE,
    inputSchema: z.strictObject({ organizationId: organizationIdInput, departmentId: departmentIdInput }),
    security: requireRole(USER_ROLE.ORGANIZATION_ADMIN),
    target: ({ organizationId }) => ({ targetOrganizationId: organizationId }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async({ organizationId, departmentId }) => actionResult(await restoreDepartment({ organizationId, departmentId })))

  registerSecuredTool(mcpServer, ctx, {
    name: "delete_department",
    title: "Delete a department",
    description: "Permanently delete an archived department, with all its issues, knowledge and memberships "
      + "(archive it first; one leading projects can't be deleted). "
      + "Requires being an admin of the organization. Confirm with the user before calling it.",
    scope: OAUTH_SCOPE.DEPARTMENTS_WRITE,
    inputSchema: z.strictObject({ organizationId: organizationIdInput, departmentId: departmentIdInput }),
    security: requireRole(USER_ROLE.ORGANIZATION_ADMIN),
    target: ({ organizationId }) => ({ targetOrganizationId: organizationId }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  }, async({ organizationId, departmentId }) => actionResult(await deleteDepartment({ organizationId, departmentId })))

  registerSecuredTool(mcpServer, ctx, {
    name: "add_department_users",
    title: "Add members to a department",
    description: "Add members of the department's organization to the department, all with the same role. "
      + "Users already in it are skipped. Requires being an admin of the department or of its organization.",
    scope: OAUTH_SCOPE.DEPARTMENTS_WRITE,
    inputSchema: z.strictObject({
      departmentId: departmentIdInput,
      userIds: z.array(userIdInput).min(1).describe("The users to add, all members of the department's organization"),
      role: departmentRoleInput,
    }),
    security: requireRole(USER_ROLE.DEPARTMENT_ADMIN),
    target: ({ departmentId }) => ({ targetDepartmentId: departmentId }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async({ departmentId, userIds, role }) => actionResult(await addDepartmentUsers({ departmentId, userIds, role })))

  registerSecuredTool(mcpServer, ctx, {
    name: "update_department_user",
    title: "Change a member's department role",
    description: "Change a member's role in a department. The user can't change their own role, unless they're an admin "
      + "of the organization and the department keeps another admin. "
      + "Requires being an admin of the department or of its organization.",
    scope: OAUTH_SCOPE.DEPARTMENTS_WRITE,
    inputSchema: z.strictObject({ departmentId: departmentIdInput, userId: userIdInput, role: departmentRoleInput }),
    security: requireRole(USER_ROLE.DEPARTMENT_ADMIN),
    target: ({ departmentId }) => ({ targetDepartmentId: departmentId }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async({ departmentId, userId, role }) => actionResult(await updateDepartmentUser({ actorId: ctx.user.id, departmentId, userId, role })))

  registerSecuredTool(mcpServer, ctx, {
    name: "remove_department_user",
    title: "Remove a member from a department",
    description: "Remove a member from a department; they stay in the organization. The user can't remove themselves, "
      + "unless they're an admin of the organization and the department keeps another admin. "
      + "Requires being an admin of the department or of its organization.",
    scope: OAUTH_SCOPE.DEPARTMENTS_WRITE,
    inputSchema: z.strictObject({ departmentId: departmentIdInput, userId: userIdInput }),
    security: requireRole(USER_ROLE.DEPARTMENT_ADMIN),
    target: ({ departmentId }) => ({ targetDepartmentId: departmentId }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  }, async({ departmentId, userId }) => actionResult(await removeDepartmentUser({ actorId: ctx.user.id, departmentId, userId })))

  // #endregion
}
