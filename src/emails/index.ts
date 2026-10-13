import type { ReactElement } from "react"
import { render } from "@react-email/render"
import { sendEmail } from "$utils/email"
import templates from "./templates"

type TemplateKey = keyof typeof templates

type TemplateProps<T extends TemplateKey> = Parameters<(typeof templates)[T]>[0]

/** What a template returns: subject and body are both translated into the request's locale. */
export type TemplateEmail = {
  body: ReactElement
  subject: string
}

/** A template rendered to an HTML body and its plain-text twin. */
export const renderTemplate = async<T extends TemplateKey>(template: T, params: TemplateProps<T>) => {
  const Component = templates[template] as (props: TemplateProps<T>) => TemplateEmail
  const { body, subject } = Component(params)

  const html = await render(body)
  const text = await render(body, { plainText: true })

  return { subject, html, text }
}

/** Renders a template in the current request's locale and sends it; throws if it couldn't be sent. */
export const sendTemplateEmail = async<T extends TemplateKey>(options: {
  to: string
  template: T
  params: TemplateProps<T>
}) => {
  const { to, template, params } = options
  const { subject, html, text } = await renderTemplate(template, params)
  await sendEmail({ to, subject, html, text })
}
