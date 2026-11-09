// The source of truth: every other locale must have the same keys (checked with `satisfies Translations`)
const en = {
  emails: {
    common: {
      footer: "You’re receiving this email because of your Alveos account.",
      fallbackLink: "If the button doesn’t work, copy this link into your browser: {{link}}",
    },
    invite: {
      subject: "{{inviterName}} invited you to join {{organizationName}} on Alveos",
      heading: "Join {{organizationName}} on Alveos",
      body: "{{inviterName}} invited you to work with them in {{organizationName}}. Set your password to finish creating your account.",
      cta: "Accept invitation",
      disclaimer: "The link expires in 7 days. If you weren’t expecting this invitation, you can ignore this email.",
    },
    addedToOrganization: {
      subject: "You’re now in {{organizationName}} on Alveos",
      heading: "Welcome to {{organizationName}}",
      body: "{{inviterName}} added you to {{organizationName}}. Log in with your Alveos account to start working there.",
      cta: "Log in",
    },
    staffInvite: {
      subject: "{{inviterName}} invited you to the Alveos staff",
      heading: "Join the Alveos staff",
      body: "{{inviterName}} invited you to the Alveos staff: you’ll see every organization on the platform and manage it from the staff dashboard. Set your password to finish creating your account.",
      cta: "Accept invitation",
      disclaimer: "The link expires in 7 days. If you weren’t expecting this invitation, you can ignore this email.",
    },
    addedToStaff: {
      subject: "You’re now on the Alveos staff",
      heading: "Welcome to the Alveos staff",
      body: "{{inviterName}} added you to the Alveos staff. Log in with your Alveos account to open the staff dashboard.",
      cta: "Log in",
    },
    resetPassword: {
      subject: "Reset your Alveos password",
      heading: "Reset your password",
      body: "We got a request to reset the password of your Alveos account. Choose a new one from the link below.",
      cta: "Choose a new password",
      disclaimer: "The link expires in 24 hours and works once. If you didn’t ask for it, ignore this email: your password stays the same.",
    },
    signUp: {
      subject: "Finish creating your Alveos account",
      heading: "Welcome to Alveos",
      body: "Confirm this is your email, then choose your name and password to finish creating your account.",
      cta: "Finish creating my account",
      disclaimer: "The link expires in 24 hours and works once. If you didn’t sign up for Alveos, you can ignore this email.",
    },
    alreadyHaveAccount: {
      subject: "You already have an Alveos account",
      heading: "You already have an account",
      body: "Someone tried to sign up for Alveos with this email, but it already has an account. Nothing changed: log in with your password.",
      cta: "Log in",
      forgotPassword: "Forgot your password? Choose a new one here: {{link}}",
    },
    passwordChanged: {
      subject: "Your Alveos password was changed",
      heading: "Your password was changed",
      body: "The password of your Alveos account was just changed, and every other device was signed out.",
      notYou: "If this wasn’t you, reset your password right away.",
      cta: "Reset password",
    },
    checklistReminder: {
      subject: "Due today in Alveos",
      heading: "Due today",
      intro: "These checklist items of yours are due today:",
      inIssue: "in {{issue}}",
      cta: "Open My work",
    },
    slaBreach: {
      subject: "SLA breached: {{issue}}",
      heading: "SLA breached",
      firstResponse: "{{issue}} is past its first-response target.",
      resolution: "{{issue}} is past its resolution target.",
      unassigned: "Nobody is assigned to it, so the admins of {{department}} get this email.",
      cta: "Open the issue",
    },
    sample: {
      subject: "Alveos email check",
      heading: "Emails are working",
      body: "This is a sample email, sent in {{locale}} to check that Alveos can send emails.",
    },
  },
  departmentTemplates: {
    statuses: {
      new: "New",
      workingOnIt: "Working on it",
      waitingForCustomer: "Waiting for the customer",
      fixed: "Fixed",
      backlog: "Backlog",
      inProgress: "In progress",
      inReview: "In review",
      blocked: "Blocked",
      released: "Released",
      toDo: "To do",
      onHold: "On hold",
      completed: "Completed",
      done: "Done",
    },
    types: {
      customerRequest: "Customer request",
      internalQuestion: "Internal question",
      bug: "Bug",
      feature: "Feature",
      task: "Task",
      request: "Request",
    },
  },
}

export type Translations = typeof en

export default en
