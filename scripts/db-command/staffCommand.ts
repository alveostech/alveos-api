import { exit } from "node:process"
import { endAllSessions } from "$domains/users/sessions"
import { ACCOUNT_ROLE } from "$types/users"
import { findUserByEmail } from "$utils/auth/email"
import service from "$utils/service"
import { CommandHandler } from "./config"

const usersService = service("users")

/** The account named on the command line, or exit: these commands act on one existing account. */
const accountFromArgs = async([email]: string[]) => {
  if (!email) {
    console.error("Pass the account's email, e.g. staff:grant ada@example.com")
    exit(1)
  }

  const user = await findUserByEmail(email)
  if (!user) {
    console.error(`No account with the email ${email}`)
    exit(1)
  }

  return user
}

/**
 * Makes an existing account Alveos staff. Only to bootstrap the first staff member: the others are
 * invited from the staff dashboard, which records who did it.
 */
export const grantStaffCommandHandler: CommandHandler = async args => {
  const user = await accountFromArgs(args)
  if (user.role === ACCOUNT_ROLE.STAFF) {
    console.log(`${user.email} is already staff`)
    return
  }
  // an invite still pending or a blocked account would hold staff powers nobody can use or should
  if (!user.accountCompleted || user.blocked) {
    console.error(`${user.email} must be a completed, unblocked account`)
    exit(1)
  }

  await usersService.update(user.id, { role: ACCOUNT_ROLE.STAFF })
  console.log(`${user.email} is now staff`)
}

/** Takes staff away from an account and ends its sessions, so the change applies right away. */
export const revokeStaffCommandHandler: CommandHandler = async args => {
  const user = await accountFromArgs(args)
  if (user.role !== ACCOUNT_ROLE.STAFF) {
    console.log(`${user.email} isn't staff`)
    return
  }
  // nobody would be left to invite staff from the dashboard
  const staffCount = await usersService.count({ where: { role: ACCOUNT_ROLE.STAFF } })
  if (staffCount <= 1) {
    console.error(`${user.email} is the last staff member: grant staff to someone else first`)
    exit(1)
  }

  await usersService.update(user.id, { role: ACCOUNT_ROLE.CUSTOMER })
  await endAllSessions(user.id)
  console.log(`${user.email} is no longer staff`)
}
