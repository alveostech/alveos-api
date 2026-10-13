import { Text } from "react-email"
import { t } from "$utils/i18n"
import type { TemplateEmail } from "."
import { EmailButton } from "./components/EmailButton"
import { EmailLayout } from "./components/EmailLayout"

type PasswordChangedEmailProps = {
  /** The forgot-password page, for an owner who didn't make the change. */
  forgotPasswordLink: string
}

/** Security notice after any password change (profile or reset), so an owner notices a takeover. */
const PasswordChangedEmail = ({ forgotPasswordLink }: PasswordChangedEmailProps): TemplateEmail => {
  const subject = t("emails.passwordChanged.subject")

  const body = (
    <EmailLayout preview={subject} heading={t("emails.passwordChanged.heading")}>
      <Text className={"text-text-neutral text-base mt-0 mb-4"}>{t("emails.passwordChanged.body")}</Text>
      <Text className={"text-text-neutral text-base mt-0 mb-6"}>{t("emails.passwordChanged.notYou")}</Text>
      <EmailButton href={forgotPasswordLink} label={t("emails.passwordChanged.cta")} />
    </EmailLayout>
  )

  return { body, subject }
}

export default PasswordChangedEmail
