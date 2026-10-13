// Reads the emails the API sent locally, from MailHog's API (no tests of its own).
import env from "$env"

type MailhogMessage = {
  Content: {
    Headers: Record<string, string[] | undefined>
    Body: string
  }
}

const mailhogUrl = `http://${env.MAILHOG_HOST}:${env.MAILHOG_UI_PORT}`

/** Quoted-printable text to a string: "=XX" are UTF-8 bytes (so "’" is "=E2=80=99"), `underscoreIsSpace` in headers. */
const decodeQuoted = (encoded: string, underscoreIsSpace = false) => {
  const bytes: number[] = []
  for (let i = 0; i < encoded.length; i++) {
    const char = encoded[i] ?? ""
    const hex = encoded.slice(i + 1, i + 3)
    if (char === "=" && /^[0-9A-F]{2}$/i.test(hex)) {
      bytes.push(parseInt(hex, 16))
      i += 2
    } else if (char === "_" && underscoreIsSpace) {
      bytes.push(0x20)
    } else {
      bytes.push(...Buffer.from(char))
    }
  }
  return Buffer.from(bytes).toString("utf8")
}

// nodemailer sends the bodies quoted-printable, with soft line breaks ("=\n")
const decodeQuotedPrintable = (body: string) => decodeQuoted(body.replace(/=\r?\n/g, ""))

// …and non-ASCII headers as RFC 2047 encoded words: "=?UTF-8?Q?You=E2=80=99re_now?= =?UTF-8?Q?_in?="
const decodeHeader = (header: string) =>
  header
    .replace(/\?=\s+=\?/g, "?==?") // the space between two encoded words isn't part of the text
    .replace(/=\?UTF-8\?([QB])\?([^?]*)\?=/gi, (_, encoding: string, text: string) =>
      encoding.toUpperCase() === "B" ? Buffer.from(text, "base64").toString("utf8") : decodeQuoted(text, true),
    )

/** The `code` query parameter of the first link to `path` in an email body. */
export const linkCode = (body: string, path: string) =>
  new RegExp(`${path}\\?code=([0-9a-f]+)`).exec(body)?.[1] ?? null

/** The latest email sent to `to`, or null; retried briefly, as delivery to MailHog isn't instant. */
export const latestEmailTo = async(to: string) => {
  for (let attempt = 0; attempt < 10; attempt++) {
    const res = await fetch(`${mailhogUrl}/api/v2/search?kind=to&query=${encodeURIComponent(to)}&limit=1`)
    const { items } = await res.json() as { items: MailhogMessage[] }
    const [message] = items
    if (message) {
      return {
        subject: decodeHeader(message.Content.Headers.Subject?.[0] ?? ""),
        body: decodeQuotedPrintable(message.Content.Body),
      }
    }
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  return null
}
