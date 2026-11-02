import type { Translations } from "./en"

export default {
  emails: {
    common: {
      footer: "Ricevi questa email per via del tuo account Alveos.",
      fallbackLink: "Se il pulsante non funziona, copia questo link nel browser: {{link}}",
    },
    invite: {
      subject: "{{inviterName}} ti invita a unirti a {{organizationName}} su Alveos",
      heading: "Unisciti a {{organizationName}} su Alveos",
      body: "{{inviterName}} ti invita a lavorare insieme in {{organizationName}}. Imposta la tua password per completare il tuo account.",
      cta: "Accetta l’invito",
      disclaimer: "Il link scade tra 7 giorni. Se non aspettavi questo invito, puoi ignorare questa email.",
    },
    addedToOrganization: {
      subject: "Ora fai parte di {{organizationName}} su Alveos",
      heading: "Benvenuti in {{organizationName}}",
      body: "{{inviterName}} ha aggiunto il tuo account a {{organizationName}}. Accedi con il tuo account Alveos per iniziare a lavorarci.",
      cta: "Accedi",
    },
    resetPassword: {
      subject: "Reimposta la tua password di Alveos",
      heading: "Reimposta la password",
      body: "Abbiamo ricevuto una richiesta per reimpostare la password del tuo account Alveos. Scegline una nuova dal link qui sotto.",
      cta: "Scegli una nuova password",
      disclaimer: "Il link scade tra 24 ore e funziona una sola volta. Se non l’hai richiesto, ignora questa email: la tua password resta la stessa.",
    },
    passwordChanged: {
      subject: "La password di Alveos è stata cambiata",
      heading: "Password cambiata",
      body: "La password del tuo account Alveos è appena stata cambiata, e la sessione è stata chiusa su tutti gli altri dispositivi.",
      notYou: "Se non hai cambiato tu la password, reimpostala subito.",
      cta: "Reimposta la password",
    },
    checklistReminder: {
      subject: "In scadenza oggi su Alveos",
      heading: "In scadenza oggi",
      intro: "Questi elementi della tua checklist scadono oggi:",
      inIssue: "in {{issue}}",
      cta: "Apri Il mio lavoro",
    },
    slaBreach: {
      subject: "SLA superato: {{issue}}",
      heading: "SLA superato",
      firstResponse: "{{issue}} ha superato il tempo previsto per la prima risposta.",
      resolution: "{{issue}} ha superato il tempo previsto per la risoluzione.",
      unassigned: "Non è assegnato a nessuno, quindi ricevono questa email gli admin di {{department}}.",
      cta: "Apri l'issue",
    },
    sample: {
      subject: "Verifica delle email di Alveos",
      heading: "Le email funzionano",
      body: "Questa è un’email di prova, inviata in {{locale}} per verificare che Alveos possa inviare email.",
    },
  },
  departmentTemplates: {
    statuses: {
      new: "Nuovo",
      workingOnIt: "In lavorazione",
      waitingForCustomer: "In attesa del cliente",
      fixed: "Risolto",
      backlog: "Backlog",
      inProgress: "In corso",
      inReview: "In revisione",
      blocked: "Bloccato",
      released: "Rilasciato",
      toDo: "Da fare",
      onHold: "In sospeso",
      completed: "Completato",
      done: "Fatto",
    },
    types: {
      customerRequest: "Richiesta cliente",
      internalQuestion: "Domanda interna",
      bug: "Bug",
      feature: "Funzionalità",
      task: "Attività",
      request: "Richiesta",
    },
  },
} satisfies Translations
