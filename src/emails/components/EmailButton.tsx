import { Button, Text } from "react-email"
import { t } from "$utils/i18n"

type EmailButtonProps = {
  href: string
  label: string
}

/** The email's main action, with the raw link under it for clients that block buttons. */
export const EmailButton = ({ href, label }: EmailButtonProps) => (
  <>
    <Button href={href} className={"bg-surface-action text-text-action rounded-lg px-5 py-3 text-sm font-semibold"}>
      {label}
    </Button>
    <Text className={"text-text-neutral-subtle text-xs mt-6 mb-0 break-all"}>
      {t("emails.common.fallbackLink", { link: href })}
    </Text>
  </>
)
