import argon2 from "argon2"
import env from "$env"

const pepper = Buffer.from(env.AUTH_PASSWORD_PEPPER)

export const hashPassword = (password: string): Promise<string> =>
  argon2.hash(password, { secret: pepper })

export const verifyPassword = (hash: string, password: string): Promise<boolean> =>
  argon2.verify(hash, password, { secret: pepper })
