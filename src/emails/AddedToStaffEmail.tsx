import { Text } from "react-email"
import { t } from "$utils/i18n"
import type { TemplateEmail } from "."
import { EmailButton } from "./components/EmailButton"
import { EmailLayout } from "./components/EmailLayout"

type AddedToStaffEmailProps = {
  inviterName: string
  /** The staff dashboard: through the login page if they're signed out. */
  staffDashboardLink: string
}

/** To someone who already has an Alveos account: they're staff now, nothing to accept. */
const AddedToStaffEmail = ({ inviterName, staffDashboardLink }: AddedToStaffEmailProps): TemplateEmail => {
  const subject = t("emails.addedToStaff.subject")

  const body = (
    <EmailLayout preview={subject} heading={t("emails.addedToStaff.heading")}>
      <Text className={"text-text-neutral text-base mt-0 mb-6"}>{t("emails.addedToStaff.body", { inviterName })}</Text>
      <EmailButton href={staffDashboardLink} label={t("emails.addedToStaff.cta")} />
    </EmailLayout>
  )

  return { body, subject }
}

export default AddedToStaffEmail
