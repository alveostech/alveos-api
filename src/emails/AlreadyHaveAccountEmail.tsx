import { Text } from "react-email"
import { t } from "$utils/i18n"
import type { TemplateEmail } from "."
import { EmailButton } from "./components/EmailButton"
import { EmailLayout } from "./components/EmailLayout"

type AlreadyHaveAccountEmailProps = {
  loginLink: string
  forgotPasswordLink: string
}

/** Someone signed up with the email of an existing account: the account stays as it is. */
const AlreadyHaveAccountEmail = ({ loginLink, forgotPasswordLink }: AlreadyHaveAccountEmailProps): TemplateEmail => {
  const subject = t("emails.alreadyHaveAccount.subject")

  const body = (
    <EmailLayout preview={subject} heading={t("emails.alreadyHaveAccount.heading")}>
      <Text className={"text-text-neutral text-base mt-0 mb-6"}>{t("emails.alreadyHaveAccount.body")}</Text>
      <EmailButton href={loginLink} label={t("emails.alreadyHaveAccount.cta")} />
      <Text className={"text-text-neutral-subtle text-xs mt-4 mb-0"}>
        {t("emails.alreadyHaveAccount.forgotPassword", { link: forgotPasswordLink })}
      </Text>
    </EmailLayout>
  )

  return { body, subject }
}

export default AlreadyHaveAccountEmail
