import { defineRelations } from "drizzle-orm"
import * as schemas from "."

const relations = defineRelations(schemas, r => ({
  usersTable: {
    sessions: r.many.sessionsTable({
      from: r.usersTable.id,
      to: r.sessionsTable.userId,
    }),
    organizationUsers: r.many.organizationUsersTable({
      from: r.usersTable.id,
      to: r.organizationUsersTable.userId,
    }),
    codes: r.many.codesTable({
      from: r.usersTable.id,
      to: r.codesTable.userId,
    }),
  },
  codesTable: {
    user: r.one.usersTable({
      from: r.codesTable.userId,
      to: r.usersTable.id,
    }),
  },
  sessionsTable: {
    user: r.one.usersTable({
      from: r.sessionsTable.userId,
      to: r.usersTable.id,
    }),
  },
  organizationsTable: {
    organizationUsers: r.many.organizationUsersTable({
      from: r.organizationsTable.id,
      to: r.organizationUsersTable.organizationId,
    }),
    departments: r.many.departmentsTable({
      from: r.organizationsTable.id,
      to: r.departmentsTable.organizationId,
    }),
  },
  organizationUsersTable: {
    organization: r.one.organizationsTable({
      from: r.organizationUsersTable.organizationId,
      to: r.organizationsTable.id,
    }),
    user: r.one.usersTable({
      from: r.organizationUsersTable.userId,
      to: r.usersTable.id,
    }),
    departmentUsers: r.many.departmentUsersTable({
      from: r.organizationUsersTable.id,
      to: r.departmentUsersTable.organizationUserId,
    }),
    projectMembers: r.many.projectMembersTable({
      from: r.organizationUsersTable.id,
      to: r.projectMembersTable.organizationUserId,
    }),
  },
  departmentsTable: {
    organization: r.one.organizationsTable({
      from: r.departmentsTable.organizationId,
      to: r.organizationsTable.id,
    }),
    departmentUsers: r.many.departmentUsersTable({
      from: r.departmentsTable.id,
      to: r.departmentUsersTable.departmentId,
    }),
    issueStatuses: r.many.issueStatusesTable({
      from: r.departmentsTable.id,
      to: r.issueStatusesTable.departmentId,
    }),
    issueTypes: r.many.issueTypesTable({
      from: r.departmentsTable.id,
      to: r.issueTypesTable.departmentId,
    }),
    issues: r.many.issuesTable({
      from: r.departmentsTable.id,
      to: r.issuesTable.departmentId,
    }),
  },
  departmentUsersTable: {
    department: r.one.departmentsTable({
      from: r.departmentUsersTable.departmentId,
      to: r.departmentsTable.id,
    }),
    organizationUser: r.one.organizationUsersTable({
      from: r.departmentUsersTable.organizationUserId,
      to: r.organizationUsersTable.id,
    }),
  },
  projectsTable: {
    leadDepartment: r.one.departmentsTable({
      from: r.projectsTable.leadDepartmentId,
      to: r.departmentsTable.id,
      optional: false,
    }),
    creator: r.one.usersTable({
      from: r.projectsTable.creatorId,
      to: r.usersTable.id,
    }),
    members: r.many.projectMembersTable({
      from: r.projectsTable.id,
      to: r.projectMembersTable.projectId,
    }),
    issues: r.many.issuesTable({
      from: r.projectsTable.id,
      to: r.issuesTable.projectId,
    }),
  },
  projectMembersTable: {
    project: r.one.projectsTable({
      from: r.projectMembersTable.projectId,
      to: r.projectsTable.id,
    }),
    organizationUser: r.one.organizationUsersTable({
      from: r.projectMembersTable.organizationUserId,
      to: r.organizationUsersTable.id,
      optional: false,
    }),
  },
  issueStatusesTable: {
    department: r.one.departmentsTable({
      from: r.issueStatusesTable.departmentId,
      to: r.departmentsTable.id,
    }),
  },
  issueTypesTable: {
    fields: r.many.issueTypeFieldsTable({
      from: r.issueTypesTable.id,
      to: r.issueTypeFieldsTable.typeId,
    }),
    department: r.one.departmentsTable({
      from: r.issueTypesTable.departmentId,
      to: r.departmentsTable.id,
    }),
  },
  issuesTable: {
    department: r.one.departmentsTable({
      from: r.issuesTable.departmentId,
      to: r.departmentsTable.id,
      optional: false,
    }),
    type: r.one.issueTypesTable({
      from: r.issuesTable.typeId,
      to: r.issueTypesTable.id,
      optional: false,
    }),
    status: r.one.issueStatusesTable({
      from: r.issuesTable.statusId,
      to: r.issueStatusesTable.id,
      optional: false,
    }),
    assignee: r.one.usersTable({
      from: r.issuesTable.assigneeId,
      to: r.usersTable.id,
      alias: "issueAssignee",
    }),
    creator: r.one.usersTable({
      from: r.issuesTable.creatorId,
      to: r.usersTable.id,
      alias: "issueCreator",
    }),
    events: r.many.issueEventsTable({
      from: r.issuesTable.id,
      to: r.issueEventsTable.issueId,
    }),
    messages: r.many.issueMessagesTable({
      from: r.issuesTable.id,
      to: r.issueMessagesTable.issueId,
    }),
    checklistItems: r.many.issueChecklistItemsTable({
      from: r.issuesTable.id,
      to: r.issueChecklistItemsTable.issueId,
    }),
    fieldValues: r.many.issueFieldValuesTable({
      from: r.issuesTable.id,
      to: r.issueFieldValuesTable.issueId,
    }),
    project: r.one.projectsTable({
      from: r.issuesTable.projectId,
      to: r.projectsTable.id,
    }),
    mentions: r.many.issueMentionsTable({
      from: r.issuesTable.id,
      to: r.issueMentionsTable.issueId,
    }),
    shares: r.many.issueSharesTable({
      from: r.issuesTable.id,
      to: r.issueSharesTable.issueId,
    }),
  },
  issueSharesTable: {
    issue: r.one.issuesTable({
      from: r.issueSharesTable.issueId,
      to: r.issuesTable.id,
      optional: false,
    }),
    user: r.one.usersTable({
      from: r.issueSharesTable.userId,
      to: r.usersTable.id,
      optional: false,
      alias: "issueShareUser",
    }),
    sharedBy: r.one.usersTable({
      from: r.issueSharesTable.sharedById,
      to: r.usersTable.id,
      alias: "issueShareSharedBy",
    }),
  },
  customFieldsTable: {
    department: r.one.departmentsTable({
      from: r.customFieldsTable.departmentId,
      to: r.departmentsTable.id,
      optional: false,
    }),
    options: r.many.customFieldOptionsTable({
      from: r.customFieldsTable.id,
      to: r.customFieldOptionsTable.fieldId,
    }),
    values: r.many.issueFieldValuesTable({
      from: r.customFieldsTable.id,
      to: r.issueFieldValuesTable.fieldId,
    }),
  },
  customFieldOptionsTable: {
    field: r.one.customFieldsTable({
      from: r.customFieldOptionsTable.fieldId,
      to: r.customFieldsTable.id,
      optional: false,
    }),
  },
  issueTypeFieldsTable: {
    type: r.one.issueTypesTable({
      from: r.issueTypeFieldsTable.typeId,
      to: r.issueTypesTable.id,
      optional: false,
    }),
    field: r.one.customFieldsTable({
      from: r.issueTypeFieldsTable.fieldId,
      to: r.customFieldsTable.id,
      optional: false,
    }),
  },
  issueFieldValuesTable: {
    issue: r.one.issuesTable({
      from: r.issueFieldValuesTable.issueId,
      to: r.issuesTable.id,
      optional: false,
    }),
    field: r.one.customFieldsTable({
      from: r.issueFieldValuesTable.fieldId,
      to: r.customFieldsTable.id,
      optional: false,
    }),
    option: r.one.customFieldOptionsTable({
      from: r.issueFieldValuesTable.optionId,
      to: r.customFieldOptionsTable.id,
    }),
  },
  issueChecklistItemsTable: {
    issue: r.one.issuesTable({
      from: r.issueChecklistItemsTable.issueId,
      to: r.issuesTable.id,
      optional: false,
    }),
    assignee: r.one.usersTable({
      from: r.issueChecklistItemsTable.assigneeId,
      to: r.usersTable.id,
      alias: "checklistItemAssignee",
    }),
    creator: r.one.usersTable({
      from: r.issueChecklistItemsTable.creatorId,
      to: r.usersTable.id,
      alias: "checklistItemCreator",
    }),
  },
  issueMessagesTable: {
    issue: r.one.issuesTable({
      from: r.issueMessagesTable.issueId,
      to: r.issuesTable.id,
      optional: false,
    }),
    author: r.one.usersTable({
      from: r.issueMessagesTable.authorId,
      to: r.usersTable.id,
    }),
    attachments: r.many.issueAttachmentsTable({
      from: r.issueMessagesTable.id,
      to: r.issueAttachmentsTable.messageId,
    }),
    mentions: r.many.issueMentionsTable({
      from: r.issueMessagesTable.id,
      to: r.issueMentionsTable.messageId,
    }),
  },
  issueMentionsTable: {
    message: r.one.issueMessagesTable({
      from: r.issueMentionsTable.messageId,
      to: r.issueMessagesTable.id,
      optional: false,
    }),
    issue: r.one.issuesTable({
      from: r.issueMentionsTable.issueId,
      to: r.issuesTable.id,
      optional: false,
    }),
    user: r.one.usersTable({
      from: r.issueMentionsTable.userId,
      to: r.usersTable.id,
    }),
  },
  issueAttachmentsTable: {
    issue: r.one.issuesTable({
      from: r.issueAttachmentsTable.issueId,
      to: r.issuesTable.id,
      optional: false,
    }),
    message: r.one.issueMessagesTable({
      from: r.issueAttachmentsTable.messageId,
      to: r.issueMessagesTable.id,
    }),
    uploader: r.one.usersTable({
      from: r.issueAttachmentsTable.uploaderId,
      to: r.usersTable.id,
    }),
    transcription: r.one.transcriptionsTable({
      from: r.issueAttachmentsTable.transcriptionId,
      to: r.transcriptionsTable.id,
    }),
  },
  issueEventsTable: {
    issue: r.one.issuesTable({
      from: r.issueEventsTable.issueId,
      to: r.issuesTable.id,
    }),
    actor: r.one.usersTable({
      from: r.issueEventsTable.actorId,
      to: r.usersTable.id,
    }),
  },
  knowledgeFoldersTable: {
    parent: r.one.knowledgeFoldersTable({
      from: r.knowledgeFoldersTable.parentId,
      to: r.knowledgeFoldersTable.id,
      alias: "folderParent",
    }),
    children: r.many.knowledgeFoldersTable({
      from: r.knowledgeFoldersTable.id,
      to: r.knowledgeFoldersTable.parentId,
      alias: "folderParent",
    }),
    items: r.many.knowledgeItemsTable({
      from: r.knowledgeFoldersTable.id,
      to: r.knowledgeItemsTable.folderId,
    }),
  },
  knowledgeItemsTable: {
    folder: r.one.knowledgeFoldersTable({
      from: r.knowledgeItemsTable.folderId,
      to: r.knowledgeFoldersTable.id,
    }),
    author: r.one.usersTable({
      from: r.knowledgeItemsTable.authorId,
      to: r.usersTable.id,
    }),
    chunks: r.many.knowledgeChunksTable({
      from: r.knowledgeItemsTable.id,
      to: r.knowledgeChunksTable.itemId,
    }),
    transcription: r.one.transcriptionsTable({
      from: r.knowledgeItemsTable.transcriptionId,
      to: r.transcriptionsTable.id,
    }),
  },
  aiUsageTable: {},
  aiPromptVersionsTable: {
    author: r.one.usersTable({
      from: r.aiPromptVersionsTable.authorId,
      to: r.usersTable.id,
    }),
    organization: r.one.organizationsTable({
      from: r.aiPromptVersionsTable.organizationId,
      to: r.organizationsTable.id,
    }),
  },
  creditGrantsTable: {
    author: r.one.usersTable({
      from: r.creditGrantsTable.authorId,
      to: r.usersTable.id,
    }),
  },
  aiModelPricesTable: {
    author: r.one.usersTable({
      from: r.aiModelPricesTable.authorId,
      to: r.usersTable.id,
    }),
  },
  transcriptionsTable: {},
  issueEmbeddingsTable: {
    issue: r.one.issuesTable({
      from: r.issueEmbeddingsTable.issueId,
      to: r.issuesTable.id,
      optional: false,
    }),
  },
  knowledgeChunksTable: {
    item: r.one.knowledgeItemsTable({
      from: r.knowledgeChunksTable.itemId,
      to: r.knowledgeItemsTable.id,
      optional: false,
    }),
  },
  oidcModelsTable: {},
  issueViewsTable: {
    department: r.one.departmentsTable({
      from: r.issueViewsTable.departmentId,
      to: r.departmentsTable.id,
      optional: false,
    }),
    owner: r.one.usersTable({
      from: r.issueViewsTable.ownerId,
      to: r.usersTable.id,
      optional: false,
      alias: "issueViewOwner",
    }),
  },
  issueSourcesTable: {
    issue: r.one.issuesTable({
      from: r.issueSourcesTable.issueId,
      to: r.issuesTable.id,
      optional: false,
    }),
    attachment: r.one.issueAttachmentsTable({
      from: r.issueSourcesTable.attachmentId,
      to: r.issueAttachmentsTable.id,
      optional: false,
    }),
    uploader: r.one.usersTable({
      from: r.issueSourcesTable.uploaderId,
      to: r.usersTable.id,
      alias: "issueSourceUploader",
    }),
    processedBy: r.one.usersTable({
      from: r.issueSourcesTable.processedById,
      to: r.usersTable.id,
      alias: "issueSourceProcessedBy",
    }),
  },
  assistantConversationsTable: {
    organization: r.one.organizationsTable({
      from: r.assistantConversationsTable.organizationId,
      to: r.organizationsTable.id,
      optional: false,
    }),
    user: r.one.usersTable({
      from: r.assistantConversationsTable.userId,
      to: r.usersTable.id,
      optional: false,
    }),
    exchanges: r.many.assistantExchangesTable({
      from: r.assistantConversationsTable.id,
      to: r.assistantExchangesTable.conversationId,
    }),
  },
  assistantExchangesTable: {
    conversation: r.one.assistantConversationsTable({
      from: r.assistantExchangesTable.conversationId,
      to: r.assistantConversationsTable.id,
      optional: false,
    }),
    files: r.many.assistantFilesTable({
      from: r.assistantExchangesTable.id,
      to: r.assistantFilesTable.exchangeId,
    }),
    actions: r.many.assistantActionsTable({
      from: r.assistantExchangesTable.id,
      to: r.assistantActionsTable.exchangeId,
    }),
  },
  assistantFilesTable: {
    organization: r.one.organizationsTable({
      from: r.assistantFilesTable.organizationId,
      to: r.organizationsTable.id,
      optional: false,
    }),
    uploader: r.one.usersTable({
      from: r.assistantFilesTable.uploaderId,
      to: r.usersTable.id,
      optional: false,
    }),
    exchange: r.one.assistantExchangesTable({
      from: r.assistantFilesTable.exchangeId,
      to: r.assistantExchangesTable.id,
    }),
    transcription: r.one.transcriptionsTable({
      from: r.assistantFilesTable.transcriptionId,
      to: r.transcriptionsTable.id,
    }),
  },
  assistantActionsTable: {
    organization: r.one.organizationsTable({
      from: r.assistantActionsTable.organizationId,
      to: r.organizationsTable.id,
      optional: false,
    }),
    user: r.one.usersTable({
      from: r.assistantActionsTable.userId,
      to: r.usersTable.id,
      optional: false,
    }),
    exchange: r.one.assistantExchangesTable({
      from: r.assistantActionsTable.exchangeId,
      to: r.assistantExchangesTable.id,
    }),
  },
  staffAuditLogTable: {
    actor: r.one.usersTable({
      from: r.staffAuditLogTable.actorId,
      to: r.usersTable.id,
      alias: "staffAuditActor",
    }),
    targetUser: r.one.usersTable({
      from: r.staffAuditLogTable.targetUserId,
      to: r.usersTable.id,
      alias: "staffAuditTargetUser",
    }),
    targetOrganization: r.one.organizationsTable({
      from: r.staffAuditLogTable.targetOrganizationId,
      to: r.organizationsTable.id,
    }),
  },
  creationDraftsTable: {
    creator: r.one.usersTable({
      from: r.creationDraftsTable.creatorId,
      to: r.usersTable.id,
      optional: false,
    }),
    organization: r.one.organizationsTable({
      from: r.creationDraftsTable.organizationId,
      to: r.organizationsTable.id,
    }),
    department: r.one.departmentsTable({
      from: r.creationDraftsTable.departmentId,
      to: r.departmentsTable.id,
    }),
    files: r.many.creationDraftFilesTable({
      from: r.creationDraftsTable.id,
      to: r.creationDraftFilesTable.draftId,
    }),
  },
  creationDraftFilesTable: {
    draft: r.one.creationDraftsTable({
      from: r.creationDraftFilesTable.draftId,
      to: r.creationDraftsTable.id,
      optional: false,
    }),
    transcription: r.one.transcriptionsTable({
      from: r.creationDraftFilesTable.transcriptionId,
      to: r.transcriptionsTable.id,
    }),
  },
}))

export default relations
