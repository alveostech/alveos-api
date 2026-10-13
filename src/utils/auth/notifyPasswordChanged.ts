import { sendTemplateEmail } from "$emails/index"
import { appLinks } from "$utils/appLinks"

/**
 * Tells the account's owner their password changed. Never throws: by now the password did change,
 * and a failed notice mustn't turn that into an error — it's logged instead.
 */
export const notifyPasswordChanged = async(email: string) => {
  try {
    await sendTemplateEmail({ to: email, template: "PasswordChangedEmail", params: { forgotPasswordLink: appLinks.forgotPassword() } })
  } catch (error) {
    console.error("Password changed notice not sent", error)
  }
}
