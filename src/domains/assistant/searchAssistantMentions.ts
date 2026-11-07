import { offTriage } from "$domains/issues/fields"
import { publishedItemsWhere } from "$domains/knowledge/items"
import { readableDepartmentIds } from "$domains/knowledge/space"
import { issuesTable } from "$schemas/IssuesTable"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_STATUS_KIND } from "$types/issues"
import { PROJECT_STATUS } from "$types/projects"
import { USER_ROLE } from "$types/roles"
import { issueInReachOf, issueVisibleTo } from "$utils/auth/issueVisibility"
import { isOrganizationAdmin, requireRole } from "$utils/auth/securityHook"
import { containsPattern } from "$utils/drizzle/filters"
import service from "$utils/service"

const issuesService = service("issues")
const departmentsService = service("departments")
const projectsService = service("projects")
const knowledgeItemsService = service("knowledgeItems")

// of each kind: a menu, not a listing
const MAX_PER_KIND = 5
// e.g. "SUP-12", "sup-1" or "SUP-": an issue key, maybe still being typed
const KEY_PATTERN = /^([A-Za-z0-9]+)-(\d*)$/

/** Something Alvy can be pointed at in a question: `ref` is what goes in it, after "@". */
type AssistantMention = { kind: "issue" | "department" | "project" | "knowledge", id: number, label: string, ref: string }

/**
 * What the person can mention to Alvy in the organization, from what they can see. Without `q`, the recent
 * ones: their open issues (latest updated first), their departments and their projects. With it: issues by
 * key or title, departments and projects by name, published knowledge items by title.
 */
export const searchAssistantMentions = async({ userId, organizationId, q }: { userId: number, organizationId: number, q?: string }) => {
  const term = q?.trim() ?? ""
  const pattern = term ? containsPattern(term) : null
  const key = KEY_PATTERN.exec(term)

  const issueWhere = pattern
    ? key
      ? { department: { organizationId, issuePrefix: (key[1] ?? "").toUpperCase() }, ...key[2] ? { number: Number(key[2]) } : {} }
      : { department: { organizationId }, title: { ilike: pattern } }
    : { department: { organizationId }, assigneeId: userId, status: { kind: { ne: ISSUE_STATUS_KIND.DONE } } }

  // as All issues shows them (listOrganizationIssues): admins see every department's, others those in their reach
  const isAdmin = await isOrganizationAdmin(userId, organizationId)
  const visible = isAdmin ? [] : [issueVisibleTo(userId), { OR: [issueInReachOf(userId), { shares: { userId } }] }]

  const [issues, departments, projects, knowledge] = await Promise.all([
    issuesService.list({
      where: { ...issueWhere, RAW: table => offTriage(table as typeof issuesTable), AND: visible },
      columns: { id: true, title: true, number: true },
      with: { department: { columns: { issuePrefix: true } } },
      orderBy: { updateTimestamp: "desc", id: "desc" },
      limit: MAX_PER_KIND,
    }),
    departmentsService.list({
      where: {
        organizationId,
        departmentUsers: { organizationUser: { userId, blocked: false } },
        ...pattern ? { name: { ilike: pattern } } : {},
      },
      columns: { id: true, name: true },
      orderBy: { name: "asc" },
      limit: MAX_PER_KIND,
    }),
    projectsService.list({
      where: {
        organizationId,
        status: { ne: PROJECT_STATUS.ARCHIVED },
        members: { organizationUser: { userId, blocked: false } },
        ...pattern ? { name: { ilike: pattern } } : {},
      },
      columns: { id: true, name: true },
      orderBy: { name: "asc" },
      limit: MAX_PER_KIND,
    }),
    // knowledge only when searching: there's too much of it for "recent"
    pattern
      ? readableDepartmentIds(userId, organizationId).then(departmentIds => knowledgeItemsService.list({
        where: {
          organizationId,
          departmentId: { OR: [{ isNull: true as const }, { in: departmentIds }] },
          ...publishedItemsWhere,
          AND: [{ title: { ilike: pattern } }],
        },
        columns: { id: true, title: true },
        orderBy: { title: "asc" },
        limit: MAX_PER_KIND,
      }))
      : [],
  ])

  const mentions: AssistantMention[] = [
    ...issues.map(({ id, title, number, department }) => {
      const issueKey = `${department.issuePrefix}-${number}`
      return { kind: "issue" as const, id, label: `${issueKey} ${title}`, ref: issueKey }
    }),
    ...departments.map(({ id, name }) => ({ kind: "department" as const, id, label: name, ref: name })),
    ...projects.map(({ id, name }) => ({ kind: "project" as const, id, label: name, ref: name })),
    ...knowledge.map(({ id, title }) => ({ kind: "knowledge" as const, id, label: title, ref: title })),
  ]
  return mentions
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/mentions/search",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_MEMBER, USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["assistant"],
      operationId: "searchAssistantMentions",
      summary: "What I can mention to the assistant: issues, departments, projects and knowledge items I can see",
      description: "Without `q`: my open issues, my departments and my projects. With it: issues by key (e.g. `SUP-12`) or title, "
        + "departments and projects by name, published knowledge items by title; up to 5 of each kind. `ref` is what goes in the question after `@`.",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: { targetOrganizationId: { type: "number" } },
            required: ["targetOrganizationId"],
          },
          q: { type: "string", maxLength: 255 },
        },
        required: ["handler"],
      },
      response: {
        200: {
          type: "array",
          items: {
            type: "object",
            properties: {
              kind: { type: "string", enum: ["issue", "department", "project", "knowledge"] },
              id: { type: "number" },
              label: { type: "string" },
              ref: { type: "string" },
            },
            required: ["kind", "id", "label", "ref"],
          },
        },
      },
    },
    handler: async(req, reply) => {
      const { handler, q } = req.body
      return reply.send(await searchAssistantMentions({ userId: req.user?.id ?? 0, organizationId: handler.targetOrganizationId, q }))
    },
  })
}
