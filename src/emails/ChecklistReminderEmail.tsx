import { Link, Text } from "react-email"
import { t } from "$utils/i18n"
import type { TemplateEmail } from "."
import { EmailButton } from "./components/EmailButton"
import { EmailLayout } from "./components/EmailLayout"

type ChecklistReminderEmailProps = {
  /** The owner's items due today, each with its issue's page. */
  items: { text: string, issueTitle: string, issueLink: string }[]
  /** My work, where every open item is listed. */
  myWorkLink: string
}

/** The morning reminder for checklist items due today, one email per owner with every item they asked it for. */
const ChecklistReminderEmail = ({ items, myWorkLink }: ChecklistReminderEmailProps): TemplateEmail => {
  const subject = t("emails.checklistReminder.subject")

  const body = (
    <EmailLayout preview={subject} heading={t("emails.checklistReminder.heading")}>
      <Text className={"text-text-neutral text-base mt-0 mb-4"}>{t("emails.checklistReminder.intro")}</Text>
      {items.map(({ text, issueTitle, issueLink }) => (
        <Text key={issueLink + text} className={"text-text-neutral text-base mt-0 mb-3"}>
          <strong>{text}</strong>
          <br />
          <Link href={issueLink} className={"text-sm"}>{t("emails.checklistReminder.inIssue", { issue: issueTitle })}</Link>
        </Text>
      ))}
      <EmailButton href={myWorkLink} label={t("emails.checklistReminder.cta")} />
    </EmailLayout>
  )

  return { body, subject }
}

export default ChecklistReminderEmail
