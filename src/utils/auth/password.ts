import argon2 from "argon2"
import env from "$env"

const pepper = Buffer.from(env.AUTH_PASSWORD_PEPPER)

export const hashPassword = (password: string): Promise<string> =>
  argon2.hash(password, { secret: pepper })

export const verifyPassword = (hash: string, password: string): Promise<boolean> =>
  argon2.verify(hash, password, { secret: pepper })

// Hashed once, on first use: a real hash with the real parameters, so verifying against it costs
// as much as verifying an account's password.
let dummyHash: Promise<string> | undefined

/** Takes as long as `verifyPassword` and always fails — for when there's no account to verify against. */
export const verifyAgainstDummyHash = async(password: string): Promise<false> => {
  dummyHash ??= hashPassword("dummy password never matching any input")
  await verifyPassword(await dummyHash, password)
  return false
}
