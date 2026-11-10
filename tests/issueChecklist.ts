import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

void describe("issue checklist", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetDepartmentId: number }
  let typeId: number
  let outsider: { id: number, email: string }

  const createIssue = async(title: string) => {
    const { status, data } = await client.issues.createIssue({ handler, title, typeId, priority: "MEDIUM" })
    assert.strictEqual(status, 200, `createIssue "${title}"`)
    return data
  }

  const createItem = async(issueId: number, text: string, details: { assigneeId?: number, due?: string, reminder?: boolean } = {}) => {
    const { status, data } = await client.issues.createIssueChecklistItem({ handler, issueId, text, ...details })
    assert.strictEqual(status, 200, `createIssueChecklistItem "${text}"`)
    return data
  }

  const myItemTexts = async() => {
    const { status, data } = await client.issues.listMyChecklistItems({ nItems: 100 })
    assert.strictEqual(status, 200)
    return data.items.map(item => item.text)
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name: "Checklist desk",
      template: "SUPPORT",
    })
    handler = { targetDepartmentId: department.id }
    await client.organizations.setOrganizationUserDepartments({
      handler: { targetOrganizationId: fixture.organizationId },
      userId: fixture.member.id,
      departments: [{ departmentId: department.id, role: "MEMBER" }],
    })
    typeId = (await client.issueTypes.listIssueTypes({ handler })).data.find(type => !type.hasRequester)?.id ?? 0
    // in the organization, not in the department
    outsider = await addOrganizationMember(fixture.organizationId, "checklist-outsider")
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("createIssueChecklistItem:200 shows on the issue, oldest first, logged, and bumps it", async() => {
    const issue = await createIssue("Printer jams")

    const first = await createItem(issue.id, "  Order toner  ", { assigneeId: fixture.member.id, due: "2030-01-15", reminder: true })
    assert.strictEqual(first.text, "Order toner")
    assert.strictEqual(first.assignee?.id, fixture.member.id)
    assert.strictEqual(first.due, "2030-01-15")
    assert.strictEqual(first.reminder, true)
    assert.strictEqual(first.doneAt, null)
    const second = await client.issues.createIssueChecklistItem({ handler: { targetIssueId: issue.id }, issueId: issue.id, text: "Call the vendor" })
    assert.strictEqual(second.status, 200)

    const { data: detail } = await client.issues.getIssue({ handler, issueId: issue.id })
    assert.deepStrictEqual(detail.checklistItems.map(item => item.text), ["Order toner", "Call the vendor"])
    assert.deepStrictEqual(detail.checklist, { done: 0, total: 2 })
    const added = detail.events.filter(event => event.kind === "CHECKLIST_ITEM_ADDED")
    assert.deepStrictEqual(added.map(event => event.payload.text as string), ["Order toner", "Call the vendor"])
    assert.ok(new Date(String(detail.updateTimestamp)).getTime() > new Date(String(issue.updateTimestamp)).getTime(), "an item bumps the issue")
  })

  void it("createIssueChecklistItem:200 a reminder without a due date is dropped", async() => {
    const issue = await createIssue("No date")
    const item = await createItem(issue.id, "Whenever", { reminder: true })
    assert.strictEqual(item.reminder, false)
  })

  void it("createIssueChecklistItem:400 the owner must be a member of the department", async() => {
    const issue = await createIssue("Foreign owner")
    const { status } = await client.issues.createIssueChecklistItem({ handler, issueId: issue.id, text: "Nope", assigneeId: outsider.id })
    assert.strictEqual(status, 400)
  })

  void it("createIssueChecklistItem:403 outside the department", async() => {
    const issue = await createIssue("Off limits")
    await loginAs(outsider.email)
    const { status } = await client.issues.createIssueChecklistItem({ handler: { targetIssueId: issue.id }, issueId: issue.id, text: "Nope" })
    assert.strictEqual(status, 403)
    await loginAs(fixture.admin.email)
  })

  void it("updateIssueChecklistItem:200 saves together as one log line, resolving the new owner", async() => {
    const issue = await createIssue("Renew licence")
    const item = await createItem(issue.id, "Ask finance")

    const { status, data } = await client.issues.updateIssueChecklistItem({
      handler,
      issueId: issue.id,
      itemId: item.id,
      text: "Ask procurement",
      assigneeId: fixture.member.id,
      due: "2030-02-01",
      reminder: true,
    })
    assert.strictEqual(status, 200)
    assert.strictEqual(data.text, "Ask procurement")
    assert.strictEqual(data.assignee?.id, fixture.member.id)

    const { data: detail } = await client.issues.getIssue({ handler, issueId: issue.id })
    const updated = detail.events.filter(event => event.kind === "CHECKLIST_ITEM_UPDATED")
    const [line] = updated
    assert.strictEqual(updated.length, 1)
    assert.ok(line)
    assert.strictEqual(line.payload.text, "Ask finance")
    assert.deepStrictEqual(line.payload.changes, { text: "Ask procurement", assigneeId: fixture.member.id, due: "2030-02-01", reminder: true })
    assert.ok(detail.refs.people.some(person => person.id === fixture.member.id))
  })

  void it("updateIssueChecklistItem:200 a save that changes nothing logs nothing", async() => {
    const issue = await createIssue("Idle save")
    const item = await createItem(issue.id, "Same text")

    const { status } = await client.issues.updateIssueChecklistItem({ handler, issueId: issue.id, itemId: item.id, text: "Same text" })
    assert.strictEqual(status, 200)

    const { data: detail } = await client.issues.getIssue({ handler, issueId: issue.id })
    assert.strictEqual(detail.events.filter(event => event.kind === "CHECKLIST_ITEM_UPDATED").length, 0)
  })

  void it("updateIssueChecklistItem:200 clearing the due date clears the reminder", async() => {
    const issue = await createIssue("Lost date")
    const item = await createItem(issue.id, "Remind me", { due: "2030-03-01", reminder: true })

    const { data } = await client.issues.updateIssueChecklistItem({ handler, issueId: issue.id, itemId: item.id, due: null })
    assert.strictEqual(data.due, null)
    assert.strictEqual(data.reminder, false)
  })

  void it("updateIssueChecklistItem:400 the owner must be a member of the department", async() => {
    const issue = await createIssue("Foreign update")
    const item = await createItem(issue.id, "Keep it inside")
    const { status } = await client.issues.updateIssueChecklistItem({ handler, issueId: issue.id, itemId: item.id, assigneeId: outsider.id })
    assert.strictEqual(status, 400)
  })

  void it("updateIssueChecklistItem:404 an item of another issue", async() => {
    const issue = await createIssue("Owner of the item")
    const other = await createIssue("Not the owner")
    const item = await createItem(issue.id, "Mine")
    const { status } = await client.issues.updateIssueChecklistItem({ handler, issueId: other.id, itemId: item.id, text: "Stolen" })
    assert.strictEqual(status, 404)
  })

  void it("setIssueChecklistItemDone:200 ticks on and off, counted on lists, not logged", async() => {
    const issue = await createIssue("Tick me")
    const item = await createItem(issue.id, "Tick")
    await createItem(issue.id, "Leave")

    const ticked = await client.issues.setIssueChecklistItemDone({ handler, issueId: issue.id, itemId: item.id, done: true })
    assert.strictEqual(ticked.status, 200)
    assert.ok(ticked.data.doneAt)

    const { data: page } = await client.issues.listDepartmentIssues({ handler, nItems: 100 })
    assert.deepStrictEqual(page.items.find(row => row.id === issue.id)?.checklist, { done: 1, total: 2 })

    const unticked = await client.issues.setIssueChecklistItemDone({ handler: { targetIssueId: issue.id }, issueId: issue.id, itemId: item.id, done: false })
    assert.strictEqual(unticked.data.doneAt, null)

    const { data: detail } = await client.issues.getIssue({ handler, issueId: issue.id })
    assert.deepStrictEqual(detail.checklist, { done: 0, total: 2 })
    assert.strictEqual(detail.events.filter(event => event.kind === "CHECKLIST_ITEM_UPDATED").length, 0)
  })

  void it("setIssueChecklistItemDone:404 an item of another issue", async() => {
    const issue = await createIssue("Tick owner")
    const other = await createIssue("Tick stranger")
    const item = await createItem(issue.id, "Mine to tick")
    const { status } = await client.issues.setIssueChecklistItemDone({ handler, issueId: other.id, itemId: item.id, done: true })
    assert.strictEqual(status, 404)
  })

  void it("listMyChecklistItems:200 my open items, soonest due first, closed issues left out until reopened", async() => {
    const teammate = await addOrganizationMember(fixture.organizationId, "checklist-teammate")
    await client.organizations.setOrganizationUserDepartments({
      handler: { targetOrganizationId: fixture.organizationId },
      userId: teammate.id,
      departments: [{ departmentId: handler.targetDepartmentId, role: "MEMBER" }],
    })
    // the admin reaches the department without belonging to it, so only a member can own items;
    // the teammate owns nothing else, unlike the fixture's member
    await loginAs(teammate.email)
    const statuses = (await client.issueStatuses.listIssueStatuses({ handler })).data
    const doneStatus = statuses.find(status => status.kind === "DONE")?.id ?? 0
    const openStatus = statuses.find(status => status.kind === "OPEN")?.id ?? 0
    const issue = await createIssue("My follow-ups")
    const closing = await createIssue("About to close")
    const mine = { assigneeId: teammate.id }

    await createItem(issue.id, "No date", mine)
    await createItem(issue.id, "Later", { ...mine, due: "2030-06-01" })
    await createItem(issue.id, "Sooner", { ...mine, due: "2030-05-01" })
    await createItem(issue.id, "Someone else's", { assigneeId: fixture.member.id })
    const ticked = await createItem(issue.id, "Already done", mine)
    await client.issues.setIssueChecklistItemDone({ handler, issueId: issue.id, itemId: ticked.id, done: true })
    await createItem(closing.id, "On a closed issue", { ...mine, due: "2030-04-01" })

    const { data } = await client.issues.listMyChecklistItems({ nItems: 100 })
    assert.deepStrictEqual(data.items.map(item => item.text), ["On a closed issue", "Sooner", "Later", "No date"])
    const [soonest] = data.items
    assert.strictEqual(soonest?.issue.id, closing.id)
    assert.strictEqual(soonest.issue.key, closing.key)

    await client.issues.updateIssue({ handler, issueId: closing.id, statusId: doneStatus })
    assert.deepStrictEqual(await myItemTexts(), ["Sooner", "Later", "No date"])

    await client.issues.updateIssue({ handler, issueId: closing.id, statusId: openStatus, reopenReason: "Not done after all" })
    assert.deepStrictEqual(await myItemTexts(), ["On a closed issue", "Sooner", "Later", "No date"])
    await loginAs(fixture.admin.email)
  })
})
