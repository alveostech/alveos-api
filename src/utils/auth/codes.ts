import { createHash, randomBytes } from "crypto"
import { CODE_TYPE } from "$types/codes"
import service from "$utils/service"

const codesService = service("codes")

const DAY_MS = 24 * 60 * 60 * 1000

// Same lifetimes as the monolith
const CODE_EXPIRATION_MS: Record<CODE_TYPE, number> = {
  [CODE_TYPE.INVITE]: 7 * DAY_MS,
  [CODE_TYPE.RESET_PASSWORD]: DAY_MS,
  [CODE_TYPE.SIGN_UP]: DAY_MS,
}

export enum INVALID_CODE_REASON {
  NOT_FOUND = "NOT_FOUND",
  EXPIRED = "EXPIRED",
  ALREADY_USED = "ALREADY_USED",
}

const hashCode = (code: string) => createHash("sha256").update(code).digest("hex")

/**
 * A new one-time code for `userId`, to put in an email link — the only place the raw code ever
 * exists. Older unused codes of the same type stop working: only the latest link is valid.
 */
export const createCode = async(userId: number, type: CODE_TYPE) => {
  await disableUnusedCodes(userId, type)

  const code = randomBytes(32).toString("hex")
  await codesService.insert({
    codeHash: hashCode(code),
    type,
    userId,
    expiresAt: new Date(Date.now() + CODE_EXPIRATION_MS[type]),
  })
  return code
}

/** The code's row if it can still be used, or why it can't; `type` can be several (e.g. an invite or a sign-up). */
export const findValidCode = async(code: string, type: CODE_TYPE | CODE_TYPE[]) => {
  const [row] = await codesService.list({ where: { codeHash: hashCode(code), type: Array.isArray(type) ? { in: type } : type }, limit: 1 })

  if (!row) {
    return { valid: false as const, reason: INVALID_CODE_REASON.NOT_FOUND }
  }
  if (row.usedAt) {
    return { valid: false as const, reason: INVALID_CODE_REASON.ALREADY_USED }
  }
  if (row.expiresAt.getTime() <= Date.now()) {
    return { valid: false as const, reason: INVALID_CODE_REASON.EXPIRED }
  }
  return { valid: true as const, code: row }
}

/** Marks a code as used: it never works again. */
export const useCode = async(codeId: number) => {
  await codesService.update(codeId, { usedAt: new Date() })
}

/** Makes every unused code of this type for the user unusable (e.g. once a newer one is sent). */
export const disableUnusedCodes = async(userId: number, type: CODE_TYPE) => {
  const codes = await codesService.list({ where: { userId, type, usedAt: { isNull: true } }, columns: { id: true } })
  if (codes.length > 0) {
    await codesService.update(codes.map(({ id }) => id), { usedAt: new Date() })
  }
}
