// The source of truth: every other locale must have the same keys (checked with `satisfies Translations`)
const en = {
  emails: {
    common: {
      footer: "You’re receiving this email because of your Alveos account.",
      fallbackLink: "If the button doesn’t work, copy this link into your browser: {{link}}",
    },
    sample: {
      subject: "Alveos email check",
      heading: "Emails are working",
      body: "This is a sample email, sent in {{locale}} to check that Alveos can send emails.",
    },
  },
}

export type Translations = typeof en

export default en
