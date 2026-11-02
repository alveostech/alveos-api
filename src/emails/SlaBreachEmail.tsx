import { Text } from "react-email"
import { ISSUE_SLA_TARGET } from "$types/issues"
import { t } from "$utils/i18n"
import type { TemplateEmail } from "."
import { EmailButton } from "./components/EmailButton"
import { EmailLayout } from "./components/EmailLayout"

type SlaBreachEmailProps = {
  /** "SUP-12 Espresso machine leaks" */
  issue: string
  target: ISSUE_SLA_TARGET
  issueLink: string
  /** The department, when it goes to its admins because nobody is assigned; null for the assignee. */
  unassignedDepartment: string | null
}

/** Sent once per target when an issue's SLA is breached: to its assignee, or its department's admins. */
const SlaBreachEmail = ({ issue, target, issueLink, unassignedDepartment }: SlaBreachEmailProps): TemplateEmail => {
  const subject = t("emails.slaBreach.subject", { issue })

  const body = (
    <EmailLayout preview={subject} heading={t("emails.slaBreach.heading")}>
      <Text className={"text-text-neutral text-base mt-0 mb-4"}>
        {target === ISSUE_SLA_TARGET.FIRST_RESPONSE ? t("emails.slaBreach.firstResponse", { issue }) : t("emails.slaBreach.resolution", { issue })}
      </Text>
      {unassignedDepartment && (
        <Text className={"text-text-neutral text-base mt-0 mb-6"}>{t("emails.slaBreach.unassigned", { department: unassignedDepartment })}</Text>
      )}
      <EmailButton href={issueLink} label={t("emails.slaBreach.cta")} />
    </EmailLayout>
  )

  return { body, subject }
}

export default SlaBreachEmail
