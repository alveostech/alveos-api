import { Text } from "react-email"
import env from "$env"
import { requestContext } from "@fastify/request-context"
import { t } from "$utils/i18n"
import type { TemplateEmail } from "."
import { EmailButton } from "./components/EmailButton"
import { EmailLayout } from "./components/EmailLayout"

/** Checks the whole chain (render, translate, send): sent by the local-only `internalSendSampleEmail`. */
const SampleEmail = (): TemplateEmail => {
  const subject = t("emails.sample.subject")

  const body = (
    <EmailLayout preview={subject} heading={t("emails.sample.heading")}>
      <Text className={"text-text-neutral text-base mt-0 mb-6"}>
        {t("emails.sample.body", { locale: requestContext.get("locale") })}
      </Text>
      <EmailButton href={env.APP_BASE_URL} label={"alveos.ai"} />
    </EmailLayout>
  )

  return { body, subject }
}

export default SampleEmail
