import { Text } from "react-email"
import { t } from "$utils/i18n"
import type { TemplateEmail } from "."
import { EmailButton } from "./components/EmailButton"
import { EmailLayout } from "./components/EmailLayout"

type InviteUserEmailProps = {
  inviterName: string
  organizationName: string
  /** The complete-account page, with the invite code. */
  inviteLink: string
}

/** To someone without an Alveos account: finish creating it from the link. */
const InviteUserEmail = ({ inviterName, organizationName, inviteLink }: InviteUserEmailProps): TemplateEmail => {
  const names = { inviterName, organizationName }
  const subject = t("emails.invite.subject", names)

  const body = (
    <EmailLayout preview={subject} heading={t("emails.invite.heading", names)}>
      <Text className={"text-text-neutral text-base mt-0 mb-6"}>{t("emails.invite.body", names)}</Text>
      <EmailButton href={inviteLink} label={t("emails.invite.cta")} />
      <Text className={"text-text-neutral-subtle text-xs mt-4 mb-0"}>{t("emails.invite.disclaimer")}</Text>
    </EmailLayout>
  )

  return { body, subject }
}

export default InviteUserEmail
