import type { Translations } from "./en"

export default {
  emails: {
    common: {
      footer: "Primești acest email datorită contului tău Alveos.",
      fallbackLink: "Dacă butonul nu funcționează, copiază acest link în browser: {{link}}",
    },
    sample: {
      subject: "Verificarea emailurilor Alveos",
      heading: "Emailurile funcționează",
      body: "Acesta este un email de test, trimis în {{locale}} pentru a verifica dacă Alveos poate trimite emailuri.",
    },
  },
} satisfies Translations
