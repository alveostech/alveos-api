import { Text } from "react-email"
import { t } from "$utils/i18n"
import type { TemplateEmail } from "."
import { EmailButton } from "./components/EmailButton"
import { EmailLayout } from "./components/EmailLayout"

type SignUpEmailProps = {
  /** The complete-account page, with the sign-up code. */
  signUpLink: string
}

/** After signing up: the link proves the email is theirs, then they set their name and password. */
const SignUpEmail = ({ signUpLink }: SignUpEmailProps): TemplateEmail => {
  const subject = t("emails.signUp.subject")

  const body = (
    <EmailLayout preview={subject} heading={t("emails.signUp.heading")}>
      <Text className={"text-text-neutral text-base mt-0 mb-6"}>{t("emails.signUp.body")}</Text>
      <EmailButton href={signUpLink} label={t("emails.signUp.cta")} />
      <Text className={"text-text-neutral-subtle text-xs mt-4 mb-0"}>{t("emails.signUp.disclaimer")}</Text>
    </EmailLayout>
  )

  return { body, subject }
}

export default SignUpEmail
