import { z } from "zod"
import { assistantIssueScope } from "../issueScope"
import { MAX_FILE_READ_CHARS, readConversationFile } from "../files"
import { ISSUE_WITH, toListItem } from "$domains/issues/issues"
import { listDepartmentRecurringProblems } from "$domains/issues/listDepartmentRecurringProblems"
import { getProject } from "$domains/projects/getProject"
import { listVisibleProjects } from "$domains/projects/listProjects"
import { FILTER_OPERATOR } from "$types/filters"
import { ISSUE_PRIORITY, ISSUE_STATUS_KIND } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { isAuthorized, requireRole } from "$utils/auth/securityHook"
import { containsPattern } from "$utils/drizzle/filters"
import service from "$utils/service"
import { type AssistantToolContext, defineTool, fromResult } from "./defineTool"
import { addIssueLink, addSource } from "./found"
import { departmentIdInput } from "./readTools"

const issuesService = service("issues")
const departmentsService = service("departments")

const DEFAULT_ISSUES = 20
const MAX_ISSUES = 50
const MAX_PROJECTS = 25
// e.g. "SUP-12", or "SUP-" for a department's
const KEY_PATTERN = /^([A-Za-z0-9]+)-(\d*)$/

const PROJECT_SECURITY = requireRole(USER_ROLE.PROJECT_MEMBER)

const dateInput = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("A date, YYYY-MM-DD")

/** The start of a day (UTC), and of the day after: a date range includes both its ends. */
const dayStart = (date: string) => new Date(`${date}T00:00:00Z`)
const dayAfter = (date: string) => new Date(dayStart(date).getTime() + 24 * 60 * 60 * 1000)

const SORTS = {
  updated: { updateTimestamp: "desc", id: "desc" },
  opened: { openedAt: "desc", id: "desc" },
  due: { due: "asc", id: "asc" },
} as const

/**
 * What Alvy looks up about the person's work instead of getting it all with every question: issues,
 * recurring problems, projects, and the text of the files they shared. All as the person sees them.
 */
export const contextTools = ({ user, organizationId, fileIds = [], found }: AssistantToolContext) => [
  defineTool({
    name: "search_issues",
    description: "Find issues the person can see, newest activity first unless sorted otherwise: by key or words in the title, department, project, "
      + "assignee, status, priority, dates, or overdue. With no filter it lists the latest. "
      + "E.g. their open issues: { assignee: \"me\", open: true, sort: \"due\" }; this week's in a department: { departmentId, openedFrom }. "
      + "Get one issue's description and messages with get_issue.",
    input: z.strictObject({
      text: z.string().trim().min(1).max(200).optional().describe("An issue key (e.g. SUP-12, or SUP- for a department's) or words in the title"),
      departmentId: departmentIdInput.optional(),
      projectId: z.number().int().optional().describe("The project's id, from list_projects"),
      assignee: z.union([z.literal("me"), z.literal("unassigned"), z.number().int()]).optional()
        .describe("\"me\" (the person asking), \"unassigned\", or a person's id from get_department_options"),
      open: z.boolean().optional().describe("true: not Done yet; false: Done"),
      statusKind: z.enum(ISSUE_STATUS_KIND).optional().describe("OPEN, WAITING (on someone else) or DONE"),
      priority: z.enum(ISSUE_PRIORITY).optional(),
      openedFrom: dateInput.optional(),
      openedTo: dateInput.optional(),
      closedFrom: dateInput.optional(),
      closedTo: dateInput.optional(),
      overdue: z.boolean().optional().describe("true: due date past and not Done"),
      sort: z.enum(["updated", "opened", "due"]).optional(),
      limit: z.number().int().min(1).max(MAX_ISSUES).optional().describe(`How many, ${DEFAULT_ISSUES} by default`),
      offset: z.number().int().min(0).optional().describe("Skip this many: the previous call's nextOffset"),
    }),
    run: async input => {
      const limit = input.limit ?? DEFAULT_ISSUES
      const offset = input.offset ?? 0
      const today = new Date().toISOString().slice(0, 10)
      const key = input.text ? KEY_PATTERN.exec(input.text) : null
      const scope = await assistantIssueScope(user.id, organizationId)
      const assignee = input.assignee === "me" ? user.id : input.assignee === "unassigned" ? null : input.assignee
      const range = (from?: string, to?: string) => from || to
        ? { ...from ? { gte: dayStart(from) } : {}, ...to ? { lt: dayAfter(to) } : {} }
        : undefined
      const statusKind = input.statusKind
        ? { eq: input.statusKind }
        : input.open === undefined ? undefined : input.open ? { ne: ISSUE_STATUS_KIND.DONE } : { eq: ISSUE_STATUS_KIND.DONE }

      const rows = await issuesService.list({
        where: {
          ...scope,
          ...key
            ? { department: { organizationId, issuePrefix: (key[1] ?? "").toUpperCase() }, ...key[2] ? { number: Number(key[2]) } : {} }
            : input.text ? { title: { ilike: containsPattern(input.text) } } : {},
          ...input.departmentId === undefined ? {} : { departmentId: input.departmentId },
          ...input.projectId === undefined ? {} : { projectId: input.projectId },
          ...assignee === undefined ? {} : { assigneeId: assignee === null ? { isNull: true as const } : assignee },
          ...input.priority ? { priority: input.priority } : {},
          ...range(input.openedFrom, input.openedTo) ? { openedAt: range(input.openedFrom, input.openedTo) } : {},
          ...range(input.closedFrom, input.closedTo) ? { closedAt: range(input.closedFrom, input.closedTo) } : {},
          ...input.overdue ? { due: { lt: today }, status: { kind: { ne: ISSUE_STATUS_KIND.DONE } } } : statusKind ? { status: { kind: statusKind } } : {},
        },
        with: ISSUE_WITH,
        orderBy: SORTS[input.sort ?? "updated"],
        limit: limit + 1,
        offset,
      })

      const issues = rows.slice(0, limit).map(row => {
        const issue = toListItem(row)
        addIssueLink(found, issue.key, issue.id)
        return {
          key: issue.key,
          title: issue.title,
          status: `${issue.status.name} (${issue.status.kind})`,
          priority: issue.priority,
          department: { id: issue.department.id, name: issue.department.name },
          assignee: issue.assignee?.name ?? null,
          project: issue.project?.name ?? null,
          due: issue.due,
          sla: issue.sla ? { dueAt: issue.sla.dueAt, paused: issue.sla.paused } : null,
          openedAt: row.openedAt,
          closedAt: row.closedAt,
        }
      })
      return { data: { issues, nextOffset: rows.length > limit ? offset + limit : null } }
    },
  }),

  defineTool({
    name: "list_recurring_problems",
    description: "This week's recurring problems in the person's departments (or one of them): issues grouped by meaning, "
      + "each with how many issues it covers and the knowledge item that covers it, if any.",
    input: z.strictObject({ departmentId: departmentIdInput.optional() }),
    run: async({ departmentId }) => {
      const departments = await departmentsService.list({
        where: {
          organizationId,
          departmentUsers: { organizationUser: { userId: user.id, blocked: false } },
          ...departmentId === undefined ? {} : { id: departmentId },
        },
        columns: { id: true, name: true },
      })
      if (departmentId !== undefined && departments.length === 0) {
        return { error: `Department ${departmentId} isn't one of the person's` }
      }
      const now = new Date()
      const problems = await Promise.all(departments.map(async department => (await listDepartmentRecurringProblems({ departmentId: department.id, userId: user.id, now }) ?? [])
        .map(problem => ({
          department: department.name,
          title: problem.title,
          issues: problem.occurrences,
          coveredBy: problem.article
            ? { number: addSource(found, { ...problem.article, snippets: [] }), title: problem.article.title }
            : null,
        }))))
      return { data: problems.flat() }
    },
  }),

  defineTool({
    name: "list_projects",
    description: "The projects the person sees (theirs, and those they supervise), not archived: their lead department, members, issue counts and health.",
    input: z.strictObject({ name: z.string().trim().min(1).max(200).optional().describe("Words in the project's name") }),
    run: async({ name }) => {
      const listed = await listVisibleProjects({
        organizationId,
        userId: user.id,
        nItems: MAX_PROJECTS,
        filters: name ? [{ field: "name", operator: FILTER_OPERATOR.CONTAINS, values: [name] }] : [],
      })
      if (listed.error) {
        return { error: listed.error.message }
      }
      return {
        data: listed.data.items.map(project => ({
          projectId: project.id,
          name: project.name,
          status: project.status,
          leadDepartment: project.leadDepartment.name,
          members: project.members.length,
          myRole: project.myRole,
          issueCounts: project.issueCounts,
          health: project.health,
        })),
      }
    },
  }),

  defineTool({
    name: "get_project",
    description: "One project the person is in: its description, departments, members and issue counts. Its issues: search_issues with its projectId.",
    input: z.strictObject({ projectId: z.number().int().describe("The project's id, from list_projects") }),
    run: async({ projectId }) => {
      if (!await isAuthorized(user, PROJECT_SECURITY, { targetProjectId: projectId })) {
        return { error: `Project ${projectId} not found` }
      }
      return fromResult(await getProject({ projectId, userId: user.id }))
    },
  }),

  defineTool({
    name: "read_shared_file",
    description: "Read a file the person shared in this conversation, as listed in the prompt: a document's text, or a recording's transcript "
      + `("[mm:ss] Speaker: text"), ${MAX_FILE_READ_CHARS} characters at a time. Images are seen with the prompt instead.`,
    input: z.strictObject({
      fileId: z.number().int().describe("The file's id, as listed"),
      offset: z.number().int().min(0).optional().describe("Where to go on reading from: the previous call's nextOffset"),
    }),
    run: async({ fileId, offset }) => fromResult(await readConversationFile({ userId: user.id, organizationId, fileIds, fileId, offset })),
  }),
]
