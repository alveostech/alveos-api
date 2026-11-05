import { z } from "zod"
import { getIssue } from "$domains/issues/getIssue"
import { listDepartmentIssueLabels } from "$domains/issues/listDepartmentIssueLabels"
import { MAX_READ_CHARS, readKnowledgeItem } from "$domains/knowledge/readKnowledgeItem"
import { semanticSearchKnowledge } from "$domains/knowledge/semanticSearchKnowledge"
import { USER_ROLE } from "$types/roles"
import { isAuthorized, requireRole } from "$utils/auth/securityHook"
import service from "$utils/service"
import { type AssistantToolContext, defineTool, fromResult } from "./defineTool"
import { findIssueByKey } from "./lookups"

const issueStatusesService = service("issueStatuses")
const issueTypesService = service("issueTypes")
const issueTypeFieldsService = service("issueTypeFields")
const organizationUsersService = service("organizationUsers")

const SEARCH_RESULTS = 5
// the latest messages tell where an issue stands; the whole thread can be long
const ISSUE_MESSAGES = 10

// as the routes they mirror
const READ_ISSUE_SECURITY = requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.ISSUE_SHARED, USER_ROLE.PROJECT_ISSUE)
const DEPARTMENT_SECURITY = requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN)

export const issueKeyInput = z.string().trim().min(1).max(30).describe("The issue's key, e.g. SUP-12")
export const departmentIdInput = z.number().int().describe("The department's id, as listed in the prompt")

/** What Alvy can look up by itself, as the person asking: nothing here changes anything. */
export const readTools = ({ user, organizationId }: AssistantToolContext) => [
  defineTool({
    name: "search_knowledge",
    description: "Search the knowledge base (the organization's space and the department spaces the person reads) by meaning and exact words. "
      + "Use it with your own words, e.g. the topic of a shared file, when the passages in the prompt don't cover what's asked. "
      + "Each result has its best passages; cite results by title. Drafts never show up.",
    input: z.strictObject({
      query: z.string().trim().min(1).max(1000).describe("What to look for: a question or a few words"),
    }),
    run: async({ query }) => {
      const { items } = await semanticSearchKnowledge({ userId: user.id, organizationId, q: query, nItems: SEARCH_RESULTS })
      return {
        data: items.map(item => ({
          itemId: item.id,
          type: item.type,
          title: item.title,
          // null: the organization's own space
          departmentId: item.departmentId,
          url: item.url,
          passages: item.snippets,
        })),
      }
    },
  }),

  defineTool({
    name: "read_knowledge_item",
    description: `Read the whole text of a knowledge item found with search_knowledge or in the prompt: an article's Markdown or a document's text, ${MAX_READ_CHARS} characters at a time. `
      + "Read an article before proposing to update it.",
    input: z.strictObject({
      itemId: z.number().int().describe("The item's id"),
      offset: z.number().int().min(0).optional().describe("Where to go on reading from: the previous call's nextOffset"),
    }),
    run: async({ itemId, offset }) => fromResult(await readKnowledgeItem({ userId: user.id, organizationId, itemId, offset })),
  }),

  defineTool({
    name: "get_issue",
    description: "Get an issue by its key: its properties, description, checklist and latest messages. Use it before proposing to update an issue.",
    input: z.strictObject({ key: issueKeyInput }),
    run: async({ key }) => {
      const found = await findIssueByKey(organizationId, key)
      // also for an issue the person can't see: its existence stays hidden
      if (!found || !await isAuthorized(user, READ_ISSUE_SECURITY, { targetIssueId: found.id, actsOnIssueId: found.id })) {
        return { error: `Issue ${key} not found` }
      }
      const result = await getIssue({ departmentId: found.departmentId, issueId: found.id, userId: user.id })
      if (result.error) {
        return { error: result.error.message }
      }
      const issue = result.data
      return {
        data: {
          key: issue.key,
          title: issue.title,
          description: issue.description,
          type: issue.type.name,
          status: issue.status,
          priority: issue.priority,
          department: issue.department,
          assignee: issue.assignee,
          due: issue.due,
          labels: issue.labels,
          project: issue.project,
          checklist: issue.checklistItems.map(item => ({ text: item.text, done: item.doneAt !== null })),
          latestMessages: issue.messages.slice(-ISSUE_MESSAGES).map(message => ({
            author: message.author?.name ?? null,
            internal: message.internal,
            body: message.body,
            at: message.creationTimestamp,
          })),
        },
      }
    },
  }),

  defineTool({
    name: "get_department_options",
    description: "What issues of a department can be set to: its issue types, statuses, people who can be assigned and labels in use. "
      + "Use it before proposing to create an issue, or to change an issue's status, assignee or labels, to get valid ids.",
    input: z.strictObject({ departmentId: departmentIdInput }),
    run: async({ departmentId }) => {
      if (!await isAuthorized(user, DEPARTMENT_SECURITY, { targetDepartmentId: departmentId })) {
        return { error: `Department ${departmentId} not found among the person's departments` }
      }
      const [types, requiredFields, statuses, memberships, labels] = await Promise.all([
        issueTypesService.list({ where: { departmentId, archived: false }, columns: { id: true, name: true, hasRequester: true } }),
        issueTypeFieldsService.list({ where: { type: { departmentId }, required: true }, columns: { typeId: true } }),
        issueStatusesService.list({ where: { departmentId }, columns: { id: true, name: true, kind: true } }),
        organizationUsersService.list({
          where: { blocked: false, departmentUsers: { departmentId } },
          columns: {},
          with: { user: { columns: { id: true, name: true } } },
        }),
        listDepartmentIssueLabels({ departmentId }),
      ])
      return {
        data: {
          // a type with required fields can't be picked: Alvy doesn't fill custom fields
          types: types.map(type => ({ ...type, hasRequiredFields: requiredFields.some(field => field.typeId === type.id) })),
          statuses,
          people: memberships.flatMap(({ user: person }) => (person ? [person] : [])),
          labels,
        },
      }
    },
  }),
]
