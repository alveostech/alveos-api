import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import { ACCOUNT_ROLE, AVATAR_COLOR } from "$types/users"
import { fail, ok } from "$utils/actionResult"
import { CODE_TYPE } from "$types/codes"
import service from "$utils/service"
import { transaction } from "$utils/drizzle/transaction"
import { isUniqueViolation } from "$utils/drizzle/errors"
import { findUserByEmail, normalizeEmail } from "$utils/auth/email"
import { createCode } from "$utils/auth/codes"
import { appLinks } from "$utils/appLinks"
import { sendTemplateEmail } from "$emails/index"
import { checkDepartmentAssignments, departmentAssignmentsSchema } from "./departmentAssignments"

const usersService = service("users")
const organizationsService = service("organizations")
const organizationUsersService = service("organizationUsers")
const departmentUsersService = service("departmentUsers")

const messageSchema = {
  type: "object",
  properties: {
    message: { type: "string" },
  },
  required: ["message"],
  additionalProperties: false,
} as const

const randomAvatarColor = () => {
  const colors = Object.values(AVATAR_COLOR)
  return colors[Math.floor(Math.random() * colors.length)]
}

type InviteOrganizationUserInput = {
  /** The name the email is sent on behalf of. */
  inviterName: string
  organizationId: number
  /** Used only for a new account; they can change it when completing it. */
  name: string
  email: string
  role: ORGANIZATION_USER_ROLE
  departments: { departmentId: number, role: DEPARTMENT_USER_ROLE }[]
}

/**
 * Invites someone to the organization by email, creating a pending account if they have none;
 * shared by the route and the MCP tool. Nothing is saved if the email can't be sent.
 */
export const inviteOrganizationUser = async({ inviterName, organizationId, role, departments, ...input }: InviteOrganizationUserInput) => {
  const name = input.name.trim()
  const email = normalizeEmail(input.email)
  const alreadyMember = () => fail(409, "This person is already a member of the organization")

  const checked = await checkDepartmentAssignments(organizationId, departments)
  if (checked.error) {
    return fail(checked.error.status, checked.error.message)
  }

  const existing = await findUserByEmail(email)
  if (existing?.blocked) {
    return fail(409, "This account can't be invited")
  }
  if (existing) {
    const [membership] = await organizationUsersService.list({ where: { organizationId, userId: existing.id }, limit: 1 })
    if (membership) {
      return alreadyMember()
    }
  }

  const organization = await organizationsService.getOrFail(organizationId)

  const result = await transaction(async() => {
    const user = existing ?? await usersService.insert({
      name,
      email,
      role: ACCOUNT_ROLE.CUSTOMER,
      avatarColor: randomAvatarColor(),
      accountCompleted: false,
    })

    const membership = await organizationUsersService.insert({ organizationId, userId: user.id, role })
    if (departments.length > 0) {
      await departmentUsersService.insert(departments.map(({ departmentId, role: departmentRole }) => (
        { departmentId, organizationUserId: membership.id, role: departmentRole }
      )))
    }

    // last, so a failed send rolls the whole invite back
    if (!user.accountCompleted) {
      const code = await createCode(user.id, CODE_TYPE.INVITE)
      await sendTemplateEmail({
        to: user.email,
        template: "InviteUserEmail",
        params: { inviterName, organizationName: organization.name, inviteLink: appLinks.completeAccount(code) },
      })
      return { userId: user.id, status: "INVITED" as const }
    }

    await sendTemplateEmail({
      to: user.email,
      template: "AddedToOrganizationEmail",
      params: { inviterName, organizationName: organization.name, loginLink: appLinks.login() },
    })
    return { userId: user.id, status: "ADDED" as const }
  }).catch((error: unknown) => {
    // the same person invited twice at once: the unique email/membership stops the second
    if (isUniqueViolation(error)) {
      return null
    }
    throw error
  })

  return result ? ok(result) : alreadyMember()
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/invite-user",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["organizations"],
      operationId: "inviteOrganizationUser",
      summary: "Invite someone to the organization by email",
      description: "Without an account: one is created, pending until they set a password from the emailed link (`INVITED`). "
        + "With an account: they're added right away and notified (`ADDED`). Nothing is saved if the email can't be sent.",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: {
              targetOrganizationId: { type: "number" },
            },
            required: ["targetOrganizationId"],
          },
          // used only for a new account; they can change it when completing it
          name: { type: "string", maxLength: 255, pattern: "\\S" },
          email: { type: "string", format: "email", maxLength: 255 },
          role: { type: "string", enum: [ORGANIZATION_USER_ROLE.ADMIN, ORGANIZATION_USER_ROLE.MEMBER] },
          departments: departmentAssignmentsSchema,
        },
        required: ["handler", "name", "email", "role", "departments"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            userId: { type: "number" },
            status: { type: "string", enum: ["INVITED", "ADDED"] },
          },
          required: ["userId", "status"],
          additionalProperties: false,
        },
        400: messageSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { name, email, role, departments } = req.body
      const result = await inviteOrganizationUser({
        inviterName: req.user?.name ?? "",
        organizationId: req.body.handler.targetOrganizationId,
        name,
        email,
        role,
        departments,
      })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
