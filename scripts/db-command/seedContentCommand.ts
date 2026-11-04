import service from "$utils/service"
import { drizzle } from "$utils/drizzle/instance"
import { aiUsageTable } from "$schemas"
import {
  CUSTOM_FIELD_KIND,
  ISSUE_CHANNEL,
  ISSUE_EVENT_KIND,
  ISSUE_PRIORITY,
  ISSUE_STATUS_KIND,
  ISSUE_VIEW_LAYOUT,
} from "$types/issues"
import { PROJECT_ISSUE_SHARERS, PROJECT_STATUS, PROJECT_USER_ROLE } from "$types/projects"
import { KNOWLEDGE_DOCUMENT_STATUS, KNOWLEDGE_INDEX_STATUS, KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { CommandHandler } from "./config"

// Realistic content layered on the skeleton the base seed creates: projects, issues with their whole
// history (messages, activity log, checklist, custom fields, shares, saved views), a knowledge base of
// articles, websites and documents, and a month of metered AI usage. Everything is looked up by the
// names and emails the base seed used, so this handler also runs on its own against an already-seeded db.
//
// Two organizations only: "Alveos Demo" (a SaaS support/engineering shop) and "Northwind Logistics"
// (a 3PL warehouse operator). The data tells a coherent story in each.

// --- time helpers -----------------------------------------------------------

const DAY = 24 * 60 * 60 * 1000
const now = Date.now()
/** A Date `days` (and optionally `hours`) in the past. */
const ago = (days: number, hours = 0) => new Date(now - days * DAY - hours * 60 * 60 * 1000)
/** "YYYY-MM-DD" for a calendar date `days` from today (negative is the past). */
const dateFromNow = (days: number) => new Date(now + days * DAY).toISOString().slice(0, 10)

const LLM_MODEL = "claude-opus-5-5"
const EMBED_MODEL = "amazon.titan-embed-text-v2:0"

// --- lookups ----------------------------------------------------------------

type Ctx = {
  users: Map<string, number> // email -> userId
  org: number
  // department name -> its ids and seeded statuses/types
  departments: Map<string, {
    id: number
    statuses: { id: number, name: string, kind: ISSUE_STATUS_KIND, position: number }[]
    types: { id: number, name: string, hasRequester: boolean }[]
    members: Map<string, number> // email -> organizationUserId
    nextNumber: number
  }>
}

const loadContext = async(organizationName: string, memberEmails: string[]): Promise<Ctx> => {
  const [organization] = await service("organizations").list({ where: { name: organizationName }, limit: 1 })
  if (!organization) {
    throw new Error(`Expected the base seed to have created the "${organizationName}" organization`)
  }

  const users = new Map<string, number>()
  for (const email of memberEmails) {
    const [user] = await service("users").list({ where: { email }, limit: 1 })
    if (user) {
      users.set(email, user.id)
    }
  }

  const orgUsers = await service("organizationUsers").list({ where: { organizationId: organization.id } })
  const orgUserByUserId = new Map(orgUsers.map(ou => [ou.userId, ou.id]))

  const departmentRows = await service("departments").list({ where: { organizationId: organization.id } })
  const departments: Ctx["departments"] = new Map()
  for (const department of departmentRows) {
    const statuses = await service("issueStatuses").list({ where: { departmentId: department.id }, orderBy: ["position"] })
    const types = await service("issueTypes").list({ where: { departmentId: department.id }, orderBy: ["position"] })
    const departmentUsers = await service("departmentUsers").list({ where: { departmentId: department.id } })

    const members = new Map<string, number>()
    for (const du of departmentUsers) {
      // reverse the organizationUserId back to an email, for readable member picks below
      const email = [...users.entries()].find(([, userId]) => orgUserByUserId.get(userId) === du.organizationUserId)?.[0]
      if (email) {
        members.set(email, du.organizationUserId)
      }
    }

    departments.set(department.name, {
      id: department.id,
      statuses: statuses.map(s => ({ id: s.id, name: s.name, kind: s.kind, position: s.position })),
      types: types.map(t => ({ id: t.id, name: t.name, hasRequester: t.hasRequester })),
      members,
      nextNumber: department.nextIssueNumber,
    })
  }

  return { users, org: organization.id, departments }
}

type Dept = Ctx["departments"] extends Map<string, infer V> ? V : never
type DeptStatus = Dept["statuses"][number]
type DeptType = Dept["types"][number]

/** A department the base seed is expected to have created; throws with a clear message otherwise. */
const requireDept = (ctx: Ctx, name: string): Dept => {
  const dept = ctx.departments.get(name)
  if (!dept) {
    throw new Error(`Expected the base seed to have created the "${name}" department`)
  }
  return dept
}

/** A seeded user by email; throws if the base seed didn't create them. */
const requireUser = (ctx: Ctx, email: string): number => {
  const id = ctx.users.get(email)
  if (id === undefined) {
    throw new Error(`Expected the base seed to have created the user "${email}"`)
  }
  return id
}

// pick a status/type by kind or position, so this survives template wording changes. Every template
// seeds at least one OPEN and one DONE status and at least one type, so these always resolve.
const statusByKind = (dept: Dept, kind: ISSUE_STATUS_KIND, nth = 0): DeptStatus => {
  const ofKind = dept.statuses.filter(s => s.kind === kind)
  const status = ofKind[nth] ?? ofKind[0] ?? dept.statuses[0]
  if (!status) {
    throw new Error("A department was seeded without statuses")
  }
  return status
}

const customerType = (dept: Dept): DeptType => {
  const type = dept.types.find(t => t.hasRequester) ?? dept.types[0]
  if (!type) {
    throw new Error("A department was seeded without types")
  }
  return type
}
const typeByIndex = (dept: Dept, i: number): DeptType => {
  const type = dept.types[i] ?? dept.types[dept.types.length - 1]
  if (!type) {
    throw new Error("A department was seeded without types")
  }
  return type
}

// --- issue builder ----------------------------------------------------------

type MessageSpec = { author?: string, body: string, internal?: boolean, daysAgo: number }
type ChecklistSpec = { text: string, assignee?: string, due?: number, done?: boolean, daysAgo: number }

type IssueSpec = {
  title: string
  description: string
  typeId: number
  statusId: number
  statusKind: ISSUE_STATUS_KIND
  priority: ISSUE_PRIORITY
  channel?: ISSUE_CHANNEL
  requesterName?: string
  assignee?: string
  creator?: string
  labels?: string[]
  openedDaysAgo: number
  due?: number
  projectId?: number
  messages?: MessageSpec[]
  checklist?: ChecklistSpec[]
  sharedWith?: string[]
  fieldValues?: { fieldId: number, text?: string, date?: string, optionId?: number }[]
}

const createIssue = async(ctx: Ctx, dept: Dept, number: number, spec: IssueSpec) => {
  const opened = ago(spec.openedDaysAgo)
  const done = spec.statusKind === ISSUE_STATUS_KIND.DONE

  const issue = await service("issues").insert({
    departmentId: dept.id,
    number,
    typeId: spec.typeId,
    statusId: spec.statusId,
    projectId: spec.projectId ?? null,
    priority: spec.priority,
    assigneeId: spec.assignee ? ctx.users.get(spec.assignee) ?? null : null,
    creatorId: spec.creator ? ctx.users.get(spec.creator) ?? null : null,
    title: spec.title,
    description: spec.description,
    due: spec.due !== undefined ? dateFromNow(spec.due) : null,
    labels: spec.labels ?? [],
    requesterName: spec.requesterName ?? null,
    channel: spec.channel ?? ISSUE_CHANNEL.INTERNAL,
    openedAt: opened,
    updateTimestamp: opened,
    closedAt: done ? ago(Math.max(0, spec.openedDaysAgo - 1)) : null,
  })

  // the creation line always opens the activity log
  await service("issueEvents").insert({
    issueId: issue.id,
    actorId: spec.creator ? ctx.users.get(spec.creator) ?? null : null,
    kind: ISSUE_EVENT_KIND.CREATED,
    payload: {},
    creationTimestamp: opened,
  })

  // messages (and a mention of the assignee on the first internal note, to fill Mentions lists)
  for (const m of spec.messages ?? []) {
    const message = await service("issueMessages").insert({
      issueId: issue.id,
      authorId: m.author ? ctx.users.get(m.author) ?? null : null,
      body: m.body,
      internal: m.internal ?? false,
      creationTimestamp: ago(m.daysAgo),
    })
    const assigneeId = spec.assignee ? ctx.users.get(spec.assignee) : undefined
    if (m.internal && assigneeId && m.author !== spec.assignee) {
      await service("issueMentions").insert({
        messageId: message.id,
        issueId: issue.id,
        userId: assigneeId,
        readTimestamp: null,
        creationTimestamp: ago(m.daysAgo),
      })
    }
  }

  // a status change event when the issue has moved on from New/Backlog
  const firstOpen = dept.statuses.find(s => s.kind === ISSUE_STATUS_KIND.OPEN)
  if (firstOpen && firstOpen.id !== spec.statusId) {
    await service("issueEvents").insert({
      issueId: issue.id,
      actorId: spec.assignee ? ctx.users.get(spec.assignee) ?? null : null,
      kind: ISSUE_EVENT_KIND.STATUS_CHANGED,
      payload: { fromStatusId: firstOpen.id, toStatusId: spec.statusId },
      creationTimestamp: ago(Math.max(0, spec.openedDaysAgo - 1)),
    })
  }

  // checklist items
  for (const c of spec.checklist ?? []) {
    const item = await service("issueChecklistItems").insert({
      issueId: issue.id,
      text: c.text,
      creatorId: spec.creator ? ctx.users.get(spec.creator) ?? null : null,
      assigneeId: c.assignee ? ctx.users.get(c.assignee) ?? null : null,
      due: c.due !== undefined ? dateFromNow(c.due) : null,
      doneAt: c.done ? ago(Math.max(0, c.daysAgo - 1)) : null,
      creationTimestamp: ago(c.daysAgo),
      updateTimestamp: ago(c.daysAgo),
    })
    await service("issueEvents").insert({
      issueId: issue.id,
      actorId: spec.creator ? ctx.users.get(spec.creator) ?? null : null,
      kind: ISSUE_EVENT_KIND.CHECKLIST_ITEM_ADDED,
      payload: { itemId: item.id, text: c.text },
      creationTimestamp: ago(c.daysAgo),
    })
  }

  // custom field values
  for (const v of spec.fieldValues ?? []) {
    await service("issueFieldValues").insert({
      issueId: issue.id,
      fieldId: v.fieldId,
      text: v.text ?? null,
      date: v.date ?? null,
      optionId: v.optionId ?? null,
    })
  }

  // shares with people outside the department
  for (const email of spec.sharedWith ?? []) {
    const userId = ctx.users.get(email)
    if (!userId) {
      continue
    }
    await service("issueShares").insert({
      issueId: issue.id,
      userId,
      sharedById: spec.assignee ? ctx.users.get(spec.assignee) ?? null : null,
      creationTimestamp: ago(spec.openedDaysAgo),
    })
    await service("issueEvents").insert({
      issueId: issue.id,
      actorId: spec.assignee ? ctx.users.get(spec.assignee) ?? null : null,
      kind: ISSUE_EVENT_KIND.SHARED,
      payload: { userId },
      creationTimestamp: ago(spec.openedDaysAgo),
    })
  }

  return issue
}

// --- Alveos Demo ------------------------------------------------------------

const seedAlveosDemo = async() => {
  const emails = [
    "admin@alveos.local", "support@alveos.local", "dev@alveos.local",
    "ops@alveos.local", "utility@alveos.local",
  ]
  const ctx = await loadContext("Alveos Demo", emails)

  const support = requireDept(ctx, "Support")
  const development = requireDept(ctx, "Development")
  const operations = requireDept(ctx, "Operations")

  // a custom field on Support's customer requests: the plan the customer is on
  const planField = await service("customFields").insert({
    departmentId: support.id,
    name: "Plan",
    kind: CUSTOM_FIELD_KIND.SINGLE_SELECT,
  })
  const planOptions = await service("customFieldOptions").insert(
    ["Free", "Pro", "Business", "Enterprise"].map((name, position) => ({ fieldId: planField.id, name, position })),
  )
  const planOption = (name: string): number => {
    const option = planOptions.find(o => o.name === name)
    if (!option) {
      throw new Error(`Unknown plan option "${name}"`)
    }
    return option.id
  }
  await service("issueTypeFields").insert({ typeId: customerType(support).id, fieldId: planField.id, required: false, position: 0 })

  // projects
  const onboarding = await service("projects").insert({
    organizationId: ctx.org,
    leadDepartmentId: development.id,
    creatorId: ctx.users.get("admin@alveos.local") ?? null,
    name: "Customer Onboarding Revamp",
    description: "Rework the first-run experience: guided setup, sample data, and in-app checklists.",
    status: PROJECT_STATUS.ACTIVE,
    startDate: dateFromNow(-40),
    endDate: dateFromNow(35),
    shareIssues: PROJECT_ISSUE_SHARERS.MEMBERS,
    showProjectName: true,
    creationTimestamp: ago(42),
    updateTimestamp: ago(3),
  })
  const q4 = await service("projects").insert({
    organizationId: ctx.org,
    leadDepartmentId: development.id,
    creatorId: ctx.users.get("dev@alveos.local") ?? null,
    name: "Q4 Reliability Push",
    description: "Burn down the incident backlog and get p99 latency under 300ms before the holiday freeze.",
    status: PROJECT_STATUS.ACTIVE,
    startDate: dateFromNow(-25),
    endDate: dateFromNow(20),
    creationTimestamp: ago(26),
    updateTimestamp: ago(1),
  })
  const migration = await service("projects").insert({
    organizationId: ctx.org,
    leadDepartmentId: operations.id,
    creatorId: ctx.users.get("ops@alveos.local") ?? null,
    name: "EU Region Migration",
    description: "Stand up eu-central-1 and move EU tenants off us-east-1.",
    status: PROJECT_STATUS.COMPLETED,
    startDate: dateFromNow(-120),
    endDate: dateFromNow(-20),
    creationTimestamp: ago(121),
    updateTimestamp: ago(20),
  })

  const projectMember = (projectId: number, email: string, role: PROJECT_USER_ROLE) => {
    const organizationUserId = support.members.get(email) ?? development.members.get(email) ?? operations.members.get(email)
    return organizationUserId ? { projectId, organizationUserId, role } : null
  }
  const members = [
    projectMember(onboarding.id, "admin@alveos.local", PROJECT_USER_ROLE.ADMIN),
    projectMember(onboarding.id, "dev@alveos.local", PROJECT_USER_ROLE.MEMBER),
    projectMember(onboarding.id, "support@alveos.local", PROJECT_USER_ROLE.MEMBER),
    projectMember(q4.id, "dev@alveos.local", PROJECT_USER_ROLE.ADMIN),
    projectMember(q4.id, "ops@alveos.local", PROJECT_USER_ROLE.MEMBER),
    projectMember(migration.id, "ops@alveos.local", PROJECT_USER_ROLE.ADMIN),
    projectMember(migration.id, "admin@alveos.local", PROJECT_USER_ROLE.MEMBER),
  ].filter((m): m is NonNullable<typeof m> => m !== null)
  if (members.length) {
    await service("projectMembers").insert(members)
  }

  // Support issues (customer requests from the public page + an internal question)
  let n = support.nextNumber
  await createIssue(ctx, support, n++, {
    title: "Can't export invoices to PDF",
    description: "Clicking **Export → PDF** on the billing page spins forever and never downloads. Chrome on Windows.",
    typeId: customerType(support).id,
    statusId: statusByKind(support, ISSUE_STATUS_KIND.DONE).id,
    statusKind: ISSUE_STATUS_KIND.DONE,
    priority: ISSUE_PRIORITY.HIGH,
    channel: ISSUE_CHANNEL.PUBLIC_PAGE,
    requesterName: "Marta Ricci",
    assignee: "support@alveos.local",
    creator: "support@alveos.local",
    labels: ["billing", "export"],
    openedDaysAgo: 12,
    fieldValues: [{ fieldId: planField.id, optionId: planOption("Business") }],
    sharedWith: ["dev@alveos.local"],
    messages: [
      { body: "Hi Marta, thanks for reaching out. Could you tell us roughly how many invoices are in the range you're exporting?", author: "support@alveos.local", daysAgo: 12 },
      { body: "About 400, the whole of last year.", daysAgo: 11 },
      { body: "Confirmed: the PDF worker times out over ~250 invoices. Handing to engineering to paginate the export.", author: "support@alveos.local", internal: true, daysAgo: 11 },
      { body: "Fixed in today's release — exports now stream in batches. Please try again and let us know!", author: "support@alveos.local", daysAgo: 1 },
    ],
  })
  await createIssue(ctx, support, n++, {
    title: "SSO login redirect loop with Okta",
    description: "After the Okta prompt we bounce back to the login screen in a loop. Started this morning.",
    typeId: customerType(support).id,
    statusId: statusByKind(support, ISSUE_STATUS_KIND.WAITING).id,
    statusKind: ISSUE_STATUS_KIND.WAITING,
    priority: ISSUE_PRIORITY.URGENT,
    channel: ISSUE_CHANNEL.EMAIL,
    requesterName: "David Okonkwo",
    assignee: "support@alveos.local",
    creator: "support@alveos.local",
    labels: ["sso", "auth"],
    openedDaysAgo: 1,
    due: 0,
    fieldValues: [{ fieldId: planField.id, optionId: planOption("Enterprise") }],
    messages: [
      { body: "We're on it. Can you share whether your Okta app uses SAML or OIDC, and when it last worked?", author: "support@alveos.local", daysAgo: 1 },
      { body: "Clock skew on the IdP suspected. Asked the customer to confirm their Okta server time.", author: "support@alveos.local", internal: true, daysAgo: 0 },
    ],
  })
  await createIssue(ctx, support, n++, {
    title: "Feature request: dark mode",
    description: "Lots of our night-shift team would love a dark theme.",
    typeId: customerType(support).id,
    statusId: statusByKind(support, ISSUE_STATUS_KIND.OPEN).id,
    statusKind: ISSUE_STATUS_KIND.OPEN,
    priority: ISSUE_PRIORITY.LOW,
    channel: ISSUE_CHANNEL.PUBLIC_PAGE,
    requesterName: "Priya Nair",
    assignee: "support@alveos.local",
    creator: "support@alveos.local",
    labels: ["feature-request", "ui"],
    openedDaysAgo: 6,
    fieldValues: [{ fieldId: planField.id, optionId: planOption("Pro") }],
    messages: [
      { body: "Thanks Priya! Logged it and linked it to our design backlog. We'll keep you posted.", author: "support@alveos.local", daysAgo: 6 },
    ],
  })
  await createIssue(ctx, support, n++, {
    title: "How do we rotate API keys without downtime?",
    description: "Internal: a customer asked and I'm not sure of the current recommendation.",
    typeId: typeByIndex(support, 1).id, // Internal question
    statusId: statusByKind(support, ISSUE_STATUS_KIND.OPEN, 1).id,
    statusKind: ISSUE_STATUS_KIND.OPEN,
    priority: ISSUE_PRIORITY.MEDIUM,
    channel: ISSUE_CHANNEL.INTERNAL,
    assignee: "dev@alveos.local",
    creator: "support@alveos.local",
    labels: ["api", "security"],
    openedDaysAgo: 3,
    messages: [
      { body: "@dev do we support two live keys during rotation yet, or is it still one at a time?", author: "support@alveos.local", internal: true, daysAgo: 3 },
      { body: "Two live keys shipped last sprint. Create the new one, swap, then revoke the old. I'll write it up in the KB.", author: "dev@alveos.local", internal: true, daysAgo: 2 },
    ],
  })
  support.nextNumber = n
  await service("departments").update(support.id, { nextIssueNumber: n })

  // Development issues (bugs, features, tasks) — several linked to projects
  let d = development.nextNumber
  await createIssue(ctx, development, d++, {
    title: "PDF export worker times out on large accounts",
    description: "Root cause of SUP-1. Paginate the invoice export and stream batches.",
    typeId: typeByIndex(development, 0).id, // Bug
    statusId: statusByKind(development, ISSUE_STATUS_KIND.DONE).id,
    statusKind: ISSUE_STATUS_KIND.DONE,
    priority: ISSUE_PRIORITY.HIGH,
    assignee: "dev@alveos.local",
    creator: "dev@alveos.local",
    labels: ["billing", "performance"],
    openedDaysAgo: 11,
    projectId: q4.id,
    checklist: [
      { text: "Reproduce with a 400-invoice fixture", assignee: "dev@alveos.local", daysAgo: 11, done: true },
      { text: "Stream export in batches of 100", assignee: "dev@alveos.local", daysAgo: 10, done: true },
      { text: "Add a regression test", assignee: "dev@alveos.local", daysAgo: 9, done: true },
    ],
    messages: [
      { body: "Confirmed the timeout. The whole PDF is built in memory before the first byte goes out.", author: "dev@alveos.local", internal: true, daysAgo: 10 },
      { body: "Shipped. Streaming now, memory flat at ~80MB for 1k invoices.", author: "dev@alveos.local", internal: true, daysAgo: 1 },
    ],
  })
  await createIssue(ctx, development, d++, {
    title: "Guided setup wizard for first login",
    description: "Three-step wizard: connect a data source, invite teammates, create the first project.",
    typeId: typeByIndex(development, 1).id, // Feature
    statusId: statusByKind(development, ISSUE_STATUS_KIND.OPEN, 1).id, // In progress
    statusKind: ISSUE_STATUS_KIND.OPEN,
    priority: ISSUE_PRIORITY.MEDIUM,
    assignee: "dev@alveos.local",
    creator: "admin@alveos.local",
    labels: ["onboarding", "ux"],
    openedDaysAgo: 20,
    due: 10,
    projectId: onboarding.id,
    checklist: [
      { text: "Wizard shell and step navigation", assignee: "dev@alveos.local", daysAgo: 18, done: true },
      { text: "Step 1: data source connection", assignee: "dev@alveos.local", daysAgo: 12, done: true },
      { text: "Step 2: teammate invites", assignee: "dev@alveos.local", due: 4, daysAgo: 8 },
      { text: "Step 3: first project from a template", assignee: "dev@alveos.local", due: 9, daysAgo: 8 },
    ],
    messages: [
      { body: "Design is signed off, mock linked in the KB. Starting on the shell.", author: "dev@alveos.local", internal: true, daysAgo: 18 },
    ],
  })
  await createIssue(ctx, development, d++, {
    title: "p99 latency spikes on the dashboard query",
    description: "The dashboard rollup query hits 1.2s p99 under load. Needs an index and a cache.",
    typeId: typeByIndex(development, 0).id, // Bug
    statusId: statusByKind(development, ISSUE_STATUS_KIND.WAITING).id, // Blocked
    statusKind: ISSUE_STATUS_KIND.WAITING,
    priority: ISSUE_PRIORITY.HIGH,
    assignee: "dev@alveos.local",
    creator: "dev@alveos.local",
    labels: ["performance", "database"],
    openedDaysAgo: 8,
    projectId: q4.id,
    messages: [
      { body: "Blocked on the read replica — waiting for Ops to provision it before I add the covering index.", author: "dev@alveos.local", internal: true, daysAgo: 2 },
    ],
  })
  await createIssue(ctx, development, d++, {
    title: "Upgrade to Node 24 and drop legacy polyfills",
    description: "Housekeeping before the holiday freeze.",
    typeId: typeByIndex(development, 2).id, // Task
    statusId: statusByKind(development, ISSUE_STATUS_KIND.OPEN).id, // Backlog
    statusKind: ISSUE_STATUS_KIND.OPEN,
    priority: ISSUE_PRIORITY.LOW,
    creator: "dev@alveos.local",
    labels: ["tech-debt"],
    openedDaysAgo: 5,
  })
  development.nextNumber = d
  await service("departments").update(development.id, { nextIssueNumber: d })

  // Operations issues
  let o = operations.nextNumber
  await createIssue(ctx, operations, o++, {
    title: "Provision read replica in us-east-1",
    description: "For the dashboard latency fix (DEV-3). Needs sign-off on the instance size.",
    typeId: typeByIndex(operations, 0).id, // Request
    statusId: statusByKind(operations, ISSUE_STATUS_KIND.OPEN, 1).id, // In progress
    statusKind: ISSUE_STATUS_KIND.OPEN,
    priority: ISSUE_PRIORITY.HIGH,
    assignee: "ops@alveos.local",
    creator: "dev@alveos.local",
    labels: ["infra", "database"],
    openedDaysAgo: 4,
    due: 1,
    projectId: q4.id,
    sharedWith: ["dev@alveos.local"],
    checklist: [
      { text: "Pick instance class (db.r6g.xlarge?)", assignee: "ops@alveos.local", daysAgo: 4, done: true },
      { text: "Terraform the replica", assignee: "ops@alveos.local", due: 1, daysAgo: 3 },
      { text: "Point the dashboard at the replica", assignee: "ops@alveos.local", due: 2, daysAgo: 3 },
    ],
    messages: [
      { body: "r6g.xlarge is plenty for the read load. Applying the Terraform now.", author: "ops@alveos.local", internal: true, daysAgo: 1 },
    ],
  })
  await createIssue(ctx, operations, o++, {
    title: "Decommission us-east-1 EU tenant shards",
    description: "Final step of the EU migration: tear down the old shards after a week of clean cutover.",
    typeId: typeByIndex(operations, 1).id, // Task
    statusId: statusByKind(operations, ISSUE_STATUS_KIND.DONE).id, // Completed
    statusKind: ISSUE_STATUS_KIND.DONE,
    priority: ISSUE_PRIORITY.MEDIUM,
    assignee: "ops@alveos.local",
    creator: "ops@alveos.local",
    labels: ["migration", "cleanup"],
    openedDaysAgo: 24,
    projectId: migration.id,
    messages: [
      { body: "Snapshots taken and retained 30 days, shards torn down. Migration complete.", author: "ops@alveos.local", internal: true, daysAgo: 20 },
    ],
  })
  operations.nextNumber = o
  await service("departments").update(operations.id, { nextIssueNumber: o })

  // a shared saved view on the Support board
  await service("issueViews").insert({
    departmentId: support.id,
    ownerId: requireUser(ctx, "support@alveos.local"),
    name: "Urgent & unresolved",
    layout: ISSUE_VIEW_LAYOUT.LIST,
    filters: [],
    hiddenStatusIds: [statusByKind(support, ISSUE_STATUS_KIND.DONE).id],
    shared: true,
    creationTimestamp: ago(15),
    updateTimestamp: ago(15),
  })

  // --- knowledge base (org space + department spaces) ---
  const handbookFolder = await service("knowledgeFolders").insert({
    organizationId: ctx.org, departmentId: null, parentId: null, name: "Company Handbook",
    creationTimestamp: ago(60), updateTimestamp: ago(60),
  })
  const supportKbFolder = await service("knowledgeFolders").insert({
    organizationId: ctx.org, departmentId: support.id, parentId: null, name: "Support Playbooks",
    creationTimestamp: ago(50), updateTimestamp: ago(50),
  })

  const articles: { title: string, content: string, folderId: number | null, departmentId: number | null, author: string, indexed?: boolean }[] = [
    {
      title: "Rotating API keys without downtime",
      departmentId: support.id, folderId: supportKbFolder.id, author: "dev@alveos.local", indexed: true,
      content: "# Rotating API keys without downtime\n\nAlveos supports two live keys at once so you can rotate with zero downtime.\n\n1. **Create** a new key in Settings → API.\n2. **Deploy** the new key to your services.\n3. **Verify** traffic is using the new key in the API logs.\n4. **Revoke** the old key.\n\nKeys never expire automatically; rotate every 90 days as a good practice.",
    },
    {
      title: "Troubleshooting Okta SSO redirect loops",
      departmentId: support.id, folderId: supportKbFolder.id, author: "support@alveos.local", indexed: true,
      content: "# Okta SSO redirect loops\n\nA redirect loop almost always means the assertion is being rejected.\n\n- **Clock skew:** the IdP and our servers must agree on time within 5 minutes.\n- **Wrong ACS URL:** confirm the app's ACS URL points at `/sso/callback`.\n- **Missing attributes:** email must be in the assertion.\n\nIf clock skew is suspected, ask the customer to confirm their Okta server time.",
    },
    {
      title: "Support escalation policy",
      departmentId: support.id, folderId: supportKbFolder.id, author: "support@alveos.local", indexed: true,
      content: "# Escalation policy\n\n- **Urgent** (prod down, security): page the on-call engineer immediately.\n- **High:** engineering within one business hour.\n- **Medium/Low:** triage in the daily standup.\n\nAlways set the issue priority before escalating so SLA timers are correct.",
    },
    {
      title: "PTO and time-off policy",
      departmentId: null, folderId: handbookFolder.id, author: "admin@alveos.local", indexed: true,
      content: "# Time off\n\nEveryone gets 25 days of paid leave a year plus public holidays. Request time off at least two weeks ahead for anything longer than three days. Sick leave doesn't count against your allowance.",
    },
    {
      title: "Onboarding wizard design (draft)",
      departmentId: development.id, folderId: null, author: "dev@alveos.local", indexed: false,
      content: "# Onboarding wizard (DRAFT)\n\nThree steps: connect a data source, invite teammates, create the first project. Still deciding whether to allow skipping step 1. Do not ship yet.",
    },
  ]
  const articleItems = new Map<string, number>()
  for (const a of articles) {
    const item = await service("knowledgeItems").insert({
      organizationId: ctx.org,
      departmentId: a.departmentId,
      folderId: a.folderId,
      type: KNOWLEDGE_ITEM_TYPE.ARTICLE,
      title: a.title,
      authorId: ctx.users.get(a.author) ?? null,
      content: a.content,
      isDraft: a.indexed === false,
      indexStatus: a.indexed ? KNOWLEDGE_INDEX_STATUS.INDEXED : KNOWLEDGE_INDEX_STATUS.PENDING,
      indexedHash: a.indexed ? "seeded" : null,
      indexedTimestamp: a.indexed ? ago(5) : null,
      creationTimestamp: ago(40),
      updateTimestamp: ago(5),
    })
    articleItems.set(a.title, item.id)
  }

  // a website and a document in the handbook
  await service("knowledgeItems").insert({
    organizationId: ctx.org, departmentId: null, folderId: handbookFolder.id,
    type: KNOWLEDGE_ITEM_TYPE.WEBSITE, title: "Status page", url: "https://status.alveos.example.com",
    authorId: ctx.users.get("ops@alveos.local") ?? null,
    indexStatus: KNOWLEDGE_INDEX_STATUS.PENDING,
    creationTimestamp: ago(30), updateTimestamp: ago(30),
  })
  await service("knowledgeItems").insert({
    organizationId: ctx.org, departmentId: null, folderId: handbookFolder.id,
    type: KNOWLEDGE_ITEM_TYPE.DOCUMENT, title: "Security Whitepaper.pdf",
    authorId: ctx.users.get("admin@alveos.local") ?? null,
    s3Key: "alveos-demo/knowledge/security-whitepaper.pdf", mimeType: "application/pdf", size: 482_133,
    documentStatus: KNOWLEDGE_DOCUMENT_STATUS.READY,
    indexStatus: KNOWLEDGE_INDEX_STATUS.INDEXED, indexedHash: "seeded", indexedTimestamp: ago(28),
    creationTimestamp: ago(29), updateTimestamp: ago(28),
  })

  // link the onboarding design article to the onboarding project
  const onboardingDraftId = articleItems.get("Onboarding wizard design (draft)")
  if (onboardingDraftId) {
    await service("projectKnowledgeItems").insert({
      projectId: onboarding.id, itemId: onboardingDraftId, linkedById: ctx.users.get("dev@alveos.local") ?? null,
      creationTimestamp: ago(18),
    })
  }

  // --- a month of metered AI usage ---
  await seedAiUsage(ctx.org, {
    assistantUser: ctx.users.get("support@alveos.local") ?? null,
    searchUser: ctx.users.get("support@alveos.local") ?? null,
    draftUser: ctx.users.get("support@alveos.local") ?? null,
    heavy: true,
  })
}

// --- Northwind Logistics ----------------------------------------------------

const seedNorthwind = async() => {
  const emails = ["nora@northwind.local", "finn@northwind.local", "utility@alveos.local"]
  const ctx = await loadContext("Northwind Logistics", emails)

  const care = requireDept(ctx, "Customer Care")
  const platform = requireDept(ctx, "Platform")
  const warehouse = requireDept(ctx, "Warehouse")
  const finance = requireDept(ctx, "Finance")

  // project spanning platform + warehouse
  const peak = await service("projects").insert({
    organizationId: ctx.org,
    leadDepartmentId: warehouse.id,
    creatorId: ctx.users.get("nora@northwind.local") ?? null,
    name: "Peak Season Readiness",
    description: "Everything needed to survive Black Friday: staffing, scanner firmware, and carrier capacity.",
    status: PROJECT_STATUS.ACTIVE,
    startDate: dateFromNow(-30),
    endDate: dateFromNow(25),
    shareIssues: PROJECT_ISSUE_SHARERS.EVERYONE,
    showProjectName: true,
    creationTimestamp: ago(31), updateTimestamp: ago(2),
  })
  const pm = (projectId: number, email: string, role: PROJECT_USER_ROLE) => {
    const organizationUserId = warehouse.members.get(email) ?? platform.members.get(email) ?? care.members.get(email)
    return organizationUserId ? { projectId, organizationUserId, role } : null
  }
  const peakMembers = [
    pm(peak.id, "nora@northwind.local", PROJECT_USER_ROLE.ADMIN),
    pm(peak.id, "finn@northwind.local", PROJECT_USER_ROLE.MEMBER),
    pm(peak.id, "utility@alveos.local", PROJECT_USER_ROLE.MEMBER),
  ].filter((m): m is NonNullable<typeof m> => m !== null)
  if (peakMembers.length) {
    await service("projectMembers").insert(peakMembers)
  }

  // Customer Care issues
  let c = care.nextNumber
  await createIssue(ctx, care, c++, {
    title: "Parcel NW-889213 marked delivered but not received",
    description: "Customer says the tracking shows delivered yesterday but nothing arrived.",
    typeId: customerType(care).id,
    statusId: statusByKind(care, ISSUE_STATUS_KIND.OPEN, 1).id,
    statusKind: ISSUE_STATUS_KIND.OPEN,
    priority: ISSUE_PRIORITY.HIGH,
    channel: ISSUE_CHANNEL.EMAIL,
    requesterName: "Giulia Fontana",
    assignee: "finn@northwind.local",
    creator: "finn@northwind.local",
    labels: ["delivery", "investigation"],
    openedDaysAgo: 2,
    due: 1,
    messages: [
      { body: "So sorry to hear that, Giulia. We've opened an investigation with the carrier and will update you within 24 hours.", author: "finn@northwind.local", daysAgo: 2 },
      { body: "Carrier GPS puts the scan two streets over. Likely wrong doorstep — asked them to retrieve and redeliver.", author: "finn@northwind.local", internal: true, daysAgo: 1 },
    ],
  })
  await createIssue(ctx, care, c++, {
    title: "Request a VAT invoice for order #4471",
    description: "Business customer needs a proper VAT invoice for their accounts.",
    typeId: customerType(care).id,
    statusId: statusByKind(care, ISSUE_STATUS_KIND.DONE).id,
    statusKind: ISSUE_STATUS_KIND.DONE,
    priority: ISSUE_PRIORITY.LOW,
    channel: ISSUE_CHANNEL.PUBLIC_PAGE,
    requesterName: "Hans Vogel",
    assignee: "finn@northwind.local",
    creator: "finn@northwind.local",
    labels: ["billing", "invoice"],
    openedDaysAgo: 7,
    sharedWith: ["nora@northwind.local"],
    messages: [
      { body: "Attached your VAT invoice for order #4471. Let us know if anything's off!", author: "finn@northwind.local", daysAgo: 6 },
    ],
  })
  care.nextNumber = c
  await service("departments").update(care.id, { nextIssueNumber: c })

  // Platform issues
  let p = platform.nextNumber
  await createIssue(ctx, platform, p++, {
    title: "Scanner firmware v3.2 drops Bluetooth under load",
    description: "Handheld scanners disconnect when the pick queue is deep. Blocks peak readiness.",
    typeId: typeByIndex(platform, 0).id, // Bug
    statusId: statusByKind(platform, ISSUE_STATUS_KIND.OPEN, 1).id, // In progress
    statusKind: ISSUE_STATUS_KIND.OPEN,
    priority: ISSUE_PRIORITY.URGENT,
    assignee: "nora@northwind.local",
    creator: "nora@northwind.local",
    labels: ["firmware", "hardware"],
    openedDaysAgo: 9,
    due: 3,
    projectId: peak.id,
    checklist: [
      { text: "Reproduce with 500-item pick queue", assignee: "nora@northwind.local", daysAgo: 9, done: true },
      { text: "Bisect firmware between v3.1 and v3.2", assignee: "nora@northwind.local", daysAgo: 6, done: true },
      { text: "Ship v3.2.1 to the test fleet", assignee: "nora@northwind.local", due: 2, daysAgo: 4 },
    ],
    messages: [
      { body: "Bisected: the BLE power-save change in v3.2 is the culprit. Reverting it for v3.2.1.", author: "nora@northwind.local", internal: true, daysAgo: 4 },
    ],
  })
  await createIssue(ctx, platform, p++, {
    title: "Carrier rate API returns stale quotes",
    description: "The rate cache isn't invalidated when a carrier updates surcharges.",
    typeId: typeByIndex(platform, 0).id, // Bug
    statusId: statusByKind(platform, ISSUE_STATUS_KIND.OPEN).id, // Backlog
    statusKind: ISSUE_STATUS_KIND.OPEN,
    priority: ISSUE_PRIORITY.MEDIUM,
    creator: "nora@northwind.local",
    labels: ["carriers", "caching"],
    openedDaysAgo: 5,
  })
  platform.nextNumber = p
  await service("departments").update(platform.id, { nextIssueNumber: p })

  // Warehouse issues
  let w = warehouse.nextNumber
  await createIssue(ctx, warehouse, w++, {
    title: "Hire and onboard 20 seasonal pickers",
    description: "Staff up aisle 4–9 for peak. Coordinate with the agency.",
    typeId: typeByIndex(warehouse, 0).id, // Request
    statusId: statusByKind(warehouse, ISSUE_STATUS_KIND.OPEN, 1).id, // In progress
    statusKind: ISSUE_STATUS_KIND.OPEN,
    priority: ISSUE_PRIORITY.HIGH,
    assignee: "finn@northwind.local",
    creator: "nora@northwind.local",
    labels: ["staffing", "peak"],
    openedDaysAgo: 14,
    due: 7,
    projectId: peak.id,
    sharedWith: ["nora@northwind.local"],
    checklist: [
      { text: "Confirm headcount with agency", assignee: "finn@northwind.local", daysAgo: 14, done: true },
      { text: "Book induction sessions", assignee: "finn@northwind.local", daysAgo: 10, done: true },
      { text: "Issue scanners and lockers", assignee: "finn@northwind.local", due: 6, daysAgo: 7 },
    ],
  })
  await createIssue(ctx, warehouse, w++, {
    title: "Forklift #3 hydraulic leak",
    description: "Slow leak under the mast. Tagged out of service until repaired.",
    typeId: typeByIndex(warehouse, 1).id, // Task
    statusId: statusByKind(warehouse, ISSUE_STATUS_KIND.WAITING).id, // On hold
    statusKind: ISSUE_STATUS_KIND.WAITING,
    priority: ISSUE_PRIORITY.MEDIUM,
    assignee: "finn@northwind.local",
    creator: "finn@northwind.local",
    labels: ["maintenance", "safety"],
    openedDaysAgo: 3,
    messages: [
      { body: "Parts on order, ETA two days. Forklift stays tagged out until then.", author: "finn@northwind.local", internal: true, daysAgo: 1 },
    ],
  })
  warehouse.nextNumber = w
  await service("departments").update(warehouse.id, { nextIssueNumber: w })

  // Finance (BLANK template: To do / Done, single Task type)
  let f = finance.nextNumber
  await createIssue(ctx, finance, f++, {
    title: "Reconcile carrier invoices for October",
    description: "Match carrier invoices against booked shipments and flag discrepancies.",
    typeId: typeByIndex(finance, 0).id, // Task
    statusId: statusByKind(finance, ISSUE_STATUS_KIND.OPEN).id, // To do
    statusKind: ISSUE_STATUS_KIND.OPEN,
    priority: ISSUE_PRIORITY.MEDIUM,
    assignee: "finn@northwind.local",
    creator: "nora@northwind.local",
    labels: ["finance", "reconciliation"],
    openedDaysAgo: 2,
    due: 5,
  })
  finance.nextNumber = f
  await service("departments").update(finance.id, { nextIssueNumber: f })

  // knowledge
  const sopFolder = await service("knowledgeFolders").insert({
    organizationId: ctx.org, departmentId: warehouse.id, parentId: null, name: "Warehouse SOPs",
    creationTimestamp: ago(45), updateTimestamp: ago(45),
  })
  await service("knowledgeItems").insert([
    {
      organizationId: ctx.org, departmentId: warehouse.id, folderId: sopFolder.id,
      type: KNOWLEDGE_ITEM_TYPE.ARTICLE, title: "Receiving and put-away SOP",
      authorId: ctx.users.get("nora@northwind.local") ?? null,
      content: "# Receiving & put-away\n\n1. Scan the inbound ASN.\n2. Count against the PO; flag shortages on the handheld.\n3. Put away to the system-directed location.\n4. Confirm the put-away scan before leaving the aisle.",
      indexStatus: KNOWLEDGE_INDEX_STATUS.INDEXED, indexedHash: "seeded", indexedTimestamp: ago(10),
      creationTimestamp: ago(45), updateTimestamp: ago(10),
    },
    {
      organizationId: ctx.org, departmentId: warehouse.id, folderId: sopFolder.id,
      type: KNOWLEDGE_ITEM_TYPE.ARTICLE, title: "Damaged goods and returns handling",
      authorId: ctx.users.get("finn@northwind.local") ?? null,
      content: "# Damaged goods & returns\n\nQuarantine damaged stock in the amber zone, photograph it, and raise a Warehouse issue with the SKU and quantity. Returns go through the RMA bench before restock.",
      indexStatus: KNOWLEDGE_INDEX_STATUS.INDEXED, indexedHash: "seeded", indexedTimestamp: ago(9),
      creationTimestamp: ago(40), updateTimestamp: ago(9),
    },
  ])
  await service("knowledgeItems").insert({
    organizationId: ctx.org, departmentId: care.id, folderId: null,
    type: KNOWLEDGE_ITEM_TYPE.WEBSITE, title: "Carrier tracking portal", url: "https://track.northwind.example.com",
    authorId: ctx.users.get("finn@northwind.local") ?? null,
    indexStatus: KNOWLEDGE_INDEX_STATUS.PENDING,
    creationTimestamp: ago(20), updateTimestamp: ago(20),
  })

  await seedAiUsage(ctx.org, {
    assistantUser: ctx.users.get("finn@northwind.local") ?? null,
    searchUser: ctx.users.get("nora@northwind.local") ?? null,
    draftUser: ctx.users.get("finn@northwind.local") ?? null,
    heavy: false,
  })
}

// --- AI usage ----------------------------------------------------------------

const seedAiUsage = async(organizationId: number, opts: {
  assistantUser: number | null
  searchUser: number | null
  draftUser: number | null
  heavy: boolean
}) => {
  const rows: (typeof aiUsageTable.$inferInsert)[] = []
  const span = opts.heavy ? 30 : 20
  const perDay = opts.heavy ? 4 : 2

  for (let day = 0; day < span; day++) {
    for (let k = 0; k < perDay; k++) {
      const when = ago(day, k * 3)
      // background indexing: embeddings, no user, no output tokens
      rows.push({
        organizationId, userId: null,
        operation: day % 2 === 0 ? AI_USAGE_OPERATION.KNOWLEDGE_INDEXING : AI_USAGE_OPERATION.ISSUE_INDEXING,
        modelId: EMBED_MODEL, inputTokens: 300 + ((day * 37 + k * 11) % 500), outputTokens: 0,
        creationTimestamp: when,
      })
    }
    // a couple of searches a day, attributed to a user
    rows.push({
      organizationId, userId: opts.searchUser,
      operation: AI_USAGE_OPERATION.KNOWLEDGE_SEARCH, modelId: EMBED_MODEL,
      inputTokens: 40 + (day % 30), outputTokens: 0, creationTimestamp: ago(day, 1),
    })
    rows.push({
      organizationId, userId: opts.searchUser,
      operation: AI_USAGE_OPERATION.ISSUE_SEARCH, modelId: EMBED_MODEL,
      inputTokens: 60 + (day % 40), outputTokens: 0, creationTimestamp: ago(day, 2),
    })
  }

  // a handful of the richer LLM operations across the month
  const llmOps: AI_USAGE_OPERATION[] = [
    AI_USAGE_OPERATION.ASSISTANT, AI_USAGE_OPERATION.ASSISTANT, AI_USAGE_OPERATION.ASSISTANT,
    AI_USAGE_OPERATION.REPLY_DRAFT, AI_USAGE_OPERATION.REPLY_DRAFT,
    AI_USAGE_OPERATION.SOURCE_REVIEW,
    AI_USAGE_OPERATION.ARTICLE_DRAFT,
  ]
  llmOps.forEach((operation, i) => {
    const user = operation === AI_USAGE_OPERATION.ASSISTANT ? opts.assistantUser : opts.draftUser
    rows.push({
      organizationId, userId: user, operation, modelId: LLM_MODEL,
      inputTokens: 1_200 + i * 350, outputTokens: 400 + i * 180, creationTimestamp: ago(i * 3 + 1, i),
    })
  })

  await drizzle.insert(aiUsageTable).values(rows)
}

// --- entry point -------------------------------------------------------------

const seedContentCommandHandler: CommandHandler = async() => {
  await seedAlveosDemo()
  await seedNorthwind()
}

export default seedContentCommandHandler
