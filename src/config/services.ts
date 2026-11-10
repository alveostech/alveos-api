import CrudMixin from "$utils/drizzle/CrudMixin"

const serviceConfigs = {
  users: CrudMixin({
    target: "usersTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["id"],
  }),
  sessions: CrudMixin({
    target: "sessionsTable",
    pk: (id: string) => ({ id }),
  }),
  codes: CrudMixin({
    target: "codesTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["id"],
  }),
  organizations: CrudMixin({
    target: "organizationsTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["id"],
  }),
  organizationUsers: CrudMixin({
    target: "organizationUsersTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["id"],
  }),
  departments: CrudMixin({
    target: "departmentsTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["id"],
  }),
  departmentUsers: CrudMixin({
    target: "departmentUsersTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["id"],
  }),
  knowledgeFolders: CrudMixin({
    target: "knowledgeFoldersTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["name"],
  }),
  knowledgeItems: CrudMixin({
    target: "knowledgeItemsTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["title"],
  }),
  issueStatuses: CrudMixin({
    target: "issueStatusesTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["position"],
  }),
  issueTypes: CrudMixin({
    target: "issueTypesTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["position"],
  }),
  projects: CrudMixin({
    target: "projectsTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["name", "id"],
  }),
  projectMembers: CrudMixin({
    target: "projectMembersTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["id"],
  }),
  issues: CrudMixin({
    target: "issuesTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["-updateTimestamp"],
  }),
  issueEvents: CrudMixin({
    target: "issueEventsTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["creationTimestamp", "id"],
  }),
  issueMessages: CrudMixin({
    target: "issueMessagesTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["creationTimestamp", "id"],
  }),
  issueMentions: CrudMixin({
    target: "issueMentionsTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["-creationTimestamp", "-id"],
  }),
  issueAttachments: CrudMixin({
    target: "issueAttachmentsTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["creationTimestamp", "id"],
  }),
  issueChecklistItems: CrudMixin({
    target: "issueChecklistItemsTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["creationTimestamp", "id"],
  }),
  customFields: CrudMixin({
    target: "customFieldsTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["creationTimestamp", "id"],
  }),
  customFieldOptions: CrudMixin({
    target: "customFieldOptionsTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["position", "id"],
  }),
  issueTypeFields: CrudMixin({
    target: "issueTypeFieldsTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["position", "id"],
  }),
  issueShares: CrudMixin({
    target: "issueSharesTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["creationTimestamp", "id"],
  }),
  issueFieldValues: CrudMixin({
    target: "issueFieldValuesTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["id"],
  }),
  issueViews: CrudMixin({
    target: "issueViewsTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["name", "id"],
  }),
  issueSources: CrudMixin({
    target: "issueSourcesTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["creationTimestamp", "id"],
  }),
  assistantConversations: CrudMixin({
    target: "assistantConversationsTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["creationTimestamp", "id"],
  }),
  assistantExchanges: CrudMixin({
    target: "assistantExchangesTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["creationTimestamp", "id"],
  }),
  assistantFiles: CrudMixin({
    target: "assistantFilesTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["creationTimestamp", "id"],
  }),
  assistantActions: CrudMixin({
    target: "assistantActionsTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["creationTimestamp", "id"],
  }),
  transcriptions: CrudMixin({
    target: "transcriptionsTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["creationTimestamp", "id"],
  }),
  creationDrafts: CrudMixin({
    target: "creationDraftsTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["-creationTimestamp", "-id"],
  }),
  creationDraftFiles: CrudMixin({
    target: "creationDraftFilesTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["creationTimestamp", "id"],
  }),
  staffAuditLog: CrudMixin({
    target: "staffAuditLogTable",
    pk: (id: number) => ({ id }),
    // newest first: the dashboard reads the latest actions
    defaultOrder: ["-creationTimestamp", "-id"],
  }),
  aiPromptVersions: CrudMixin({
    target: "aiPromptVersionsTable",
    pk: (id: number) => ({ id }),
    // newest first: the history reads the latest versions
    defaultOrder: ["-creationTimestamp", "-id"],
  }),
  creditGrants: CrudMixin({
    target: "creditGrantsTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["-creationTimestamp", "-id"],
  }),
  aiModelPrices: CrudMixin({
    target: "aiModelPricesTable",
    pk: (id: number) => ({ id }),
    // newest first: a model's first row is its current price
    defaultOrder: ["-creationTimestamp", "-id"],
  }),
}

export default serviceConfigs
