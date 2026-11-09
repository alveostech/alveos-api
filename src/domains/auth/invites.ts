import { CODE_TYPE } from "$types/codes"
import { INVALID_CODE_REASON, findValidCode } from "$utils/auth/codes"
import service from "$utils/service"

const usersService = service("users")

/** Why a link from an email (invite, password reset) can't be used, as those routes' 404. */
export const invalidCodeSchema = {
  type: "object",
  properties: {
    reason: { type: "string", enum: Object.values(INVALID_CODE_REASON) },
  },
  required: ["reason"],
  additionalProperties: false,
} as const

/** The invited (or signed-up) user behind an invite or sign-up code, if the link can still be used. */
export const findInvite = async(code: string) => {
  const found = await findValidCode(code, [CODE_TYPE.INVITE, CODE_TYPE.SIGN_UP])
  if (!found.valid) {
    return { reason: found.reason }
  }

  const user = await usersService.get(found.code.userId)
  // completed meanwhile (or blocked): the link has nothing left to do
  if (!user || user.accountCompleted || user.blocked) {
    return { reason: INVALID_CODE_REASON.ALREADY_USED }
  }

  return { user, codeId: found.code.id }
}
