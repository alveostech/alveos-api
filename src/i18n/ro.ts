import type { Translations } from "./en"

export default {
  emails: {
    common: {
      footer: "Primești acest email datorită contului tău Alveos.",
      fallbackLink: "Dacă butonul nu funcționează, copiază acest link în browser: {{link}}",
    },
    invite: {
      subject: "{{inviterName}} te-a invitat în {{organizationName}} pe Alveos",
      heading: "Alătură-te {{organizationName}} pe Alveos",
      body: "{{inviterName}} te-a invitat să lucrați împreună în {{organizationName}}. Setează-ți parola pentru a-ți finaliza contul.",
      cta: "Acceptă invitația",
      disclaimer: "Linkul expiră în 7 zile. Dacă nu te așteptai la această invitație, poți ignora acest email.",
    },
    addedToOrganization: {
      subject: "Acum faci parte din {{organizationName}} pe Alveos",
      heading: "Bun venit în {{organizationName}}",
      body: "{{inviterName}} te-a adăugat în {{organizationName}}. Conectează-te cu contul tău Alveos ca să începi să lucrezi acolo.",
      cta: "Conectează-te",
    },
    resetPassword: {
      subject: "Resetează-ți parola Alveos",
      heading: "Resetează-ți parola",
      body: "Am primit o cerere de resetare a parolei contului tău Alveos. Alege una nouă din linkul de mai jos.",
      cta: "Alege o parolă nouă",
      disclaimer: "Linkul expiră în 24 de ore și funcționează o singură dată. Dacă nu l-ai cerut, ignoră acest email: parola ta rămâne aceeași.",
    },
    passwordChanged: {
      subject: "Parola ta Alveos a fost schimbată",
      heading: "Parola a fost schimbată",
      body: "Parola contului tău Alveos tocmai a fost schimbată, iar sesiunile de pe celelalte dispozitive au fost închise.",
      notYou: "Dacă nu ai făcut tu această schimbare, resetează-ți parola imediat.",
      cta: "Resetează parola",
    },
    sample: {
      subject: "Verificarea emailurilor Alveos",
      heading: "Emailurile funcționează",
      body: "Acesta este un email de test, trimis în {{locale}} pentru a verifica dacă Alveos poate trimite emailuri.",
    },
  },
} satisfies Translations
