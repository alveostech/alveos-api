import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2"
import { createTransport } from "nodemailer"
import env from "$env"

export type SendEmailOptions = {
  to: string
  subject: string
  text?: string
  html: string
}

// Locally every email lands in MailHog (docker-compose), never in a real inbox
const sendEmailLocal = async({ to, subject, text, html }: SendEmailOptions) => {
  const transport = createTransport({ host: env.MAILHOG_HOST, port: env.MAILHOG_SMTP_PORT })
  await transport.sendMail({ from: env.EMAIL_FROM, to, subject, text, html })
}

// On AWS, through SES: credentials come from the IAM role, never from keys in the env
const sendEmailSES = async({ to, subject, text, html }: SendEmailOptions) => {
  const sesClient = new SESv2Client({ region: env.AWS_REGION })
  await sesClient.send(new SendEmailCommand({
    FromEmailAddress: env.EMAIL_FROM,
    Destination: { ToAddresses: [to] },
    Content: {
      Simple: {
        Subject: { Data: subject, Charset: "UTF-8" },
        Body: {
          Html: { Data: html, Charset: "UTF-8" },
          ...(text && { Text: { Data: text, Charset: "UTF-8" } }),
        },
      },
    },
  }))
}

/** Sends one email; throws if it couldn't be handed over to MailHog/SES. Prefer `sendTemplateEmail`. */
export const sendEmail = (options: SendEmailOptions) =>
  env.ENVIRONMENT === "local" ? sendEmailLocal(options) : sendEmailSES(options)
