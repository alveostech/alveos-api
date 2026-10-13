import type { Translations } from "./en"

export default {
  emails: {
    common: {
      footer: "Du erhältst diese E-Mail wegen deines Alveos-Kontos.",
      fallbackLink: "Falls der Button nicht funktioniert, kopiere diesen Link in deinen Browser: {{link}}",
    },
    sample: {
      subject: "Alveos-E-Mail-Test",
      heading: "E-Mails funktionieren",
      body: "Dies ist eine Test-E-Mail, gesendet auf {{locale}}, um zu prüfen, dass Alveos E-Mails senden kann.",
    },
  },
} satisfies Translations
