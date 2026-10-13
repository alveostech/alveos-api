import type { Translations } from "./en"

export default {
  emails: {
    common: {
      footer: "Ricevi questa email per via del tuo account Alveos.",
      fallbackLink: "Se il pulsante non funziona, copia questo link nel browser: {{link}}",
    },
    sample: {
      subject: "Verifica delle email di Alveos",
      heading: "Le email funzionano",
      body: "Questa è un’email di prova, inviata in {{locale}} per verificare che Alveos possa inviare email.",
    },
  },
} satisfies Translations
