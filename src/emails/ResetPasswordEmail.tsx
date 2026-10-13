import { Text } from "react-email"
import { t } from "$utils/i18n"
import type { TemplateEmail } from "."
import { EmailButton } from "./components/EmailButton"
import { EmailLayout } from "./components/EmailLayout"

type ResetPasswordEmailProps = {
  /** The reset-password page, with the reset code. */
  resetLink: string
}

/** The link to choose a new password, after a "forgot password" request. */
const ResetPasswordEmail = ({ resetLink }: ResetPasswordEmailProps): TemplateEmail => {
  const subject = t("emails.resetPassword.subject")

  const body = (
    <EmailLayout preview={subject} heading={t("emails.resetPassword.heading")}>
      <Text className={"text-text-neutral text-base mt-0 mb-6"}>{t("emails.resetPassword.body")}</Text>
      <EmailButton href={resetLink} label={t("emails.resetPassword.cta")} />
      <Text className={"text-text-neutral-subtle text-xs mt-4 mb-0"}>{t("emails.resetPassword.disclaimer")}</Text>
    </EmailLayout>
  )

  return { body, subject }
}

export default ResetPasswordEmail
