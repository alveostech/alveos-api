import { sql } from "drizzle-orm"
import service from "$utils/service"

const usersService = service("users")

/** Emails are stored lowercase and trimmed: `Ada@Example.com` and `ada@example.com` are one account. */
export const normalizeEmail = (email: string) => email.trim().toLowerCase()

/**
 * The account with this email, in any case. Compared on `lower(email)`, so accounts stored
 * before emails were normalized are still found (the unique index is on `lower(email)` too).
 */
export const findUserByEmail = async(email: string) => {
  const [user] = await usersService.list({
    where: { RAW: table => sql`lower(${table.email}) = ${normalizeEmail(email)}` },
    limit: 1,
  })
  return user ?? null
}
