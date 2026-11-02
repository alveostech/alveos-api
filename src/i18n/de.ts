import type { Translations } from "./en"

export default {
  emails: {
    common: {
      footer: "Du erhältst diese E-Mail wegen deines Alveos-Kontos.",
      fallbackLink: "Falls der Button nicht funktioniert, kopiere diesen Link in deinen Browser: {{link}}",
    },
    invite: {
      subject: "{{inviterName}} hat dich zu {{organizationName}} auf Alveos eingeladen",
      heading: "Tritt {{organizationName}} auf Alveos bei",
      body: "{{inviterName}} hat dich eingeladen, in {{organizationName}} zusammenzuarbeiten. Lege dein Passwort fest, um dein Konto fertig einzurichten.",
      cta: "Einladung annehmen",
      disclaimer: "Der Link läuft in 7 Tagen ab. Falls du diese Einladung nicht erwartet hast, kannst du diese E-Mail ignorieren.",
    },
    addedToOrganization: {
      subject: "Du bist jetzt in {{organizationName}} auf Alveos",
      heading: "Willkommen bei {{organizationName}}",
      body: "{{inviterName}} hat dich zu {{organizationName}} hinzugefügt. Melde dich mit deinem Alveos-Konto an, um dort loszulegen.",
      cta: "Anmelden",
    },
    resetPassword: {
      subject: "Setze dein Alveos-Passwort zurück",
      heading: "Passwort zurücksetzen",
      body: "Wir haben eine Anfrage erhalten, das Passwort deines Alveos-Kontos zurückzusetzen. Wähle über den Link unten ein neues.",
      cta: "Neues Passwort wählen",
      disclaimer: "Der Link läuft in 24 Stunden ab und funktioniert nur einmal. Falls du ihn nicht angefordert hast, ignoriere diese E-Mail: Dein Passwort bleibt unverändert.",
    },
    passwordChanged: {
      subject: "Dein Alveos-Passwort wurde geändert",
      heading: "Dein Passwort wurde geändert",
      body: "Das Passwort deines Alveos-Kontos wurde gerade geändert, und alle anderen Geräte wurden abgemeldet.",
      notYou: "Falls du das nicht warst, setze dein Passwort sofort zurück.",
      cta: "Passwort zurücksetzen",
    },
    checklistReminder: {
      subject: "Heute fällig in Alveos",
      heading: "Heute fällig",
      intro: "Diese Checklisten-Punkte von dir sind heute fällig:",
      inIssue: "in {{issue}}",
      cta: "Meine Arbeit öffnen",
    },
    slaBreach: {
      subject: "SLA überschritten: {{issue}}",
      heading: "SLA überschritten",
      firstResponse: "{{issue}} hat das Ziel für die erste Antwort überschritten.",
      resolution: "{{issue}} hat das Ziel für die Lösung überschritten.",
      unassigned: "Niemand ist zugewiesen, deshalb bekommen die Admins von {{department}} diese E-Mail.",
      cta: "Issue öffnen",
    },
    sample: {
      subject: "Alveos-E-Mail-Test",
      heading: "E-Mails funktionieren",
      body: "Dies ist eine Test-E-Mail, gesendet auf {{locale}}, um zu prüfen, dass Alveos E-Mails senden kann.",
    },
  },
  departmentTemplates: {
    statuses: {
      new: "Neu",
      workingOnIt: "In Bearbeitung",
      waitingForCustomer: "Warten auf Kunden",
      fixed: "Behoben",
      backlog: "Backlog",
      inProgress: "In Arbeit",
      inReview: "In Prüfung",
      blocked: "Blockiert",
      released: "Veröffentlicht",
      toDo: "Zu erledigen",
      onHold: "Pausiert",
      completed: "Abgeschlossen",
      done: "Erledigt",
    },
    types: {
      customerRequest: "Kundenanfrage",
      internalQuestion: "Interne Frage",
      bug: "Bug",
      feature: "Feature",
      task: "Aufgabe",
      request: "Anfrage",
    },
  },
} satisfies Translations
