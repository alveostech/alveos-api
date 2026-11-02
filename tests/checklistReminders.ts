import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { sendChecklistReminders } from "$jobs/checklistReminders"
import { USER_LOCALE } from "$types/users"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { latestEmailTo } from "./_mailhog"
import { createOrganizationFixture, loginAs } from "./_fixtures"

// A day no other test uses, so only this file's items are due on it
const DUE_DAY = "2031-05-05"

void describe("checklist reminders job", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetDepartmentId: number }
  let issueId: number

  const addItem = async(text: string, details: { due?: string, reminder?: boolean } = {}) => {
    const { status, data } = await client.issues.createIssueChecklistItem({
      handler: { targetIssueId: issueId },
      issueId,
      text,
      assigneeId: fixture.member.id,
      ...details,
    })
    assert.strictEqual(status, 200, `createIssueChecklistItem "${text}"`)
    return data
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    const organization = { targetOrganizationId: fixture.organizationId }
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({ handler: organization, name: "Support", template: "SUPPORT" })
    handler = { targetDepartmentId: department.id }
    await client.organizations.setOrganizationUserDepartments({
      handler: organization,
      userId: fixture.member.id,
      departments: [{ departmentId: department.id, role: "MEMBER" }],
    })

    await loginAs(fixture.member.email)
    const typeId = (await client.issueTypes.listIssueTypes({ handler })).data.find(type => !type.hasRequester)?.id ?? 0
    const { data: issue } = await client.issues.createIssue({ handler, title: "Espresso machine leaks", typeId, priority: "MEDIUM" })
    issueId = issue.id
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("emails the owner the items due that day, once, in their language", async() => {
    await addItem("Call the technician", { due: DUE_DAY, reminder: true })
    await addItem("Order the gasket", { due: DUE_DAY, reminder: true })
    await addItem("No reminder asked", { due: DUE_DAY })
    await addItem("Due another day", { due: "2031-05-06", reminder: true })
    const done = await addItem("Already done", { due: DUE_DAY, reminder: true })
    await client.issues.setIssueChecklistItemDone({ handler: { targetIssueId: issueId }, issueId, itemId: done.id, done: true })

    // never used the app with a language: English
    await service("users").update(fixture.member.id, { locale: null })
    assert.strictEqual(await sendChecklistReminders(DUE_DAY), 1, "one email for the owner")
    const email = await latestEmailTo(fixture.member.email)
    assert.strictEqual(email?.subject, "Due today in Alveos")
    assert.ok(email.body.includes("Call the technician") && email.body.includes("Order the gasket"))
    assert.ok(!email.body.includes("No reminder asked") && !email.body.includes("Due another day") && !email.body.includes("Already done"))
    assert.ok(email.body.includes(`/dashboard/issues/${issueId}`))

    assert.strictEqual(await sendChecklistReminders(DUE_DAY), 0, "not twice for the same due date")
  })

  void it("moving the due date makes the reminder due again", async() => {
    const item = await addItem("Book the visit", { due: "2031-05-04", reminder: true })
    await sendChecklistReminders("2031-05-04")
    await service("users").update(fixture.member.id, { locale: USER_LOCALE.IT })
    await client.issues.updateIssueChecklistItem({ handler: { targetIssueId: issueId }, issueId, itemId: item.id, due: "2031-05-07" })

    assert.strictEqual(await sendChecklistReminders("2031-05-07"), 1)
    const email = await latestEmailTo(fixture.member.email)
    assert.strictEqual(email?.subject, "In scadenza oggi su Alveos")
    assert.ok(email.body.includes("Book the visit"))
  })
})
