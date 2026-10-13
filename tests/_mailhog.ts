// Reads the emails the API sent locally, from MailHog's API (no tests of its own).
import env from "$env"

type MailhogMessage = {
  Content: {
    Headers: Record<string, string[] | undefined>
    Body: string
  }
}

const mailhogUrl = `http://${env.MAILHOG_HOST}:${env.MAILHOG_UI_PORT}`

/** The latest email sent to `to`, or null; retried briefly, as delivery to MailHog isn't instant. */
export const latestEmailTo = async(to: string) => {
  for (let attempt = 0; attempt < 10; attempt++) {
    const res = await fetch(`${mailhogUrl}/api/v2/search?kind=to&query=${encodeURIComponent(to)}&limit=1`)
    const { items } = await res.json() as { items: MailhogMessage[] }
    const [message] = items
    if (message) {
      return {
        subject: message.Content.Headers.Subject?.[0] ?? "",
        body: message.Content.Body,
      }
    }
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  return null
}
