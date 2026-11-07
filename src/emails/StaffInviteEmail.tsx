import { Text } from "react-email"
import { t } from "$utils/i18n"
import type { TemplateEmail } from "."
import { EmailButton } from "./components/EmailButton"
import { EmailLayout } from "./components/EmailLayout"

type StaffInviteEmailProps = {
  inviterName: string
  /** The complete-account page, with the invite code. */
  inviteLink: string
}

/** To someone without an Alveos account, invited to the staff: finish creating it from the link. */
const StaffInviteEmail = ({ inviterName, inviteLink }: StaffInviteEmailProps): TemplateEmail => {
  const subject = t("emails.staffInvite.subject", { inviterName })

  const body = (
    <EmailLayout preview={subject} heading={t("emails.staffInvite.heading")}>
      <Text className={"text-text-neutral text-base mt-0 mb-6"}>{t("emails.staffInvite.body", { inviterName })}</Text>
      <EmailButton href={inviteLink} label={t("emails.staffInvite.cta")} />
      <Text className={"text-text-neutral-subtle text-xs mt-4 mb-0"}>{t("emails.staffInvite.disclaimer")}</Text>
    </EmailLayout>
  )

  return { body, subject }
}

export default StaffInviteEmail
