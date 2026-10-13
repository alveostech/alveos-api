import { Text } from "react-email"
import { t } from "$utils/i18n"
import type { TemplateEmail } from "."
import { EmailButton } from "./components/EmailButton"
import { EmailLayout } from "./components/EmailLayout"

type AddedToOrganizationEmailProps = {
  inviterName: string
  organizationName: string
  loginLink: string
}

/** To someone who already has an Alveos account: they're in the organization, nothing to accept. */
const AddedToOrganizationEmail = ({ inviterName, organizationName, loginLink }: AddedToOrganizationEmailProps): TemplateEmail => {
  const names = { inviterName, organizationName }
  const subject = t("emails.addedToOrganization.subject", names)

  const body = (
    <EmailLayout preview={subject} heading={t("emails.addedToOrganization.heading", names)}>
      <Text className={"text-text-neutral text-base mt-0 mb-6"}>{t("emails.addedToOrganization.body", names)}</Text>
      <EmailButton href={loginLink} label={t("emails.addedToOrganization.cta")} />
    </EmailLayout>
  )

  return { body, subject }
}

export default AddedToOrganizationEmail
