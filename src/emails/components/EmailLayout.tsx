import type { ReactNode } from "react"
import { Body, Container, Font, Head, Heading, Hr, Html, Preview, Section, Tailwind, Text } from "react-email"
import { emailTailwindConfig } from "../emailTailwindConfig"
import { t } from "$utils/i18n"

type EmailLayoutProps = {
  /** The inbox preview line, after the subject. */
  preview: string
  heading: string
  children: ReactNode
}

/** The frame every Alveos email shares: card, heading, gold rule, footer. */
export const EmailLayout = ({ preview, heading, children }: EmailLayoutProps) => (
  <Html>
    <Head>
      <Font
        fontFamily={"Inter"}
        fallbackFontFamily={["Arial", "sans-serif"]}
        webFont={{
          url: "https://fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap",
          format: "woff2",
        }}
      />
    </Head>
    <Tailwind config={emailTailwindConfig}>
      <Preview>{preview}</Preview>
      <Body className={"bg-background-canvas font-sans py-8"}>
        <Container className={"max-w-xl"}>
          <Section className={"bg-surface-neutral border border-solid border-border-neutral rounded-lg px-8 pt-8 pb-4"}>
            <div className={"bg-accent-gold h-1 w-12 rounded-full mb-6"} />
            <Heading className={"text-2xl text-text-neutral font-semibold m-0 mb-6"}>{heading}</Heading>
            {children}
            <Hr className={"border-border-neutral my-6"} />
            <Text className={"text-text-neutral-subtle text-xs m-0"}>{t("emails.common.footer")}</Text>
          </Section>
        </Container>
      </Body>
    </Tailwind>
  </Html>
)
