import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

void describe("reopening a closed issue", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let department: { targetDepartmentId: number }
  let typeId: number
  let openId: number
  let waitingId: number
  let doneId: number
  // in the department: the fixture's member, a colleague and a department admin; the fixture's admin is an org admin outside it
  let colleague: { id: number, email: string }
  let departmentAdmin: { id: number, email: string }

  /** An issue created by whoever is signed in, then closed by them. */
  const closedIssue = async(title: string, assigneeId: number | null = null) => {
    const { data: issue } = await client.issues.createIssue({ handler: department, title, typeId, priority: "MEDIUM", assigneeId })
    const closed = await client.issues.updateIssue({ handler: { targetIssueId: issue.id }, issueId: issue.id, statusId: doneId })
    assert.strictEqual(closed.status, 200, "setup: closing it")
    return issue
  }

  const reopen = (issueId: number, reopenReason?: string) =>
    client.issues.updateIssue({ handler: { targetIssueId: issueId }, issueId, statusId: openId, reopenReason })

  before(async() => {
    fixture = await createOrganizationFixture()
    await loginAs(fixture.admin.email)
    const organization = { targetOrganizationId: fixture.organizationId }
    const { data: created } = await client.departments.createDepartment({ handler: organization, name: "Reopen desk", template: "SUPPORT" })
    department = { targetDepartmentId: created.id }
    colleague = await addOrganizationMember(fixture.organizationId, "reopen-colleague")
    departmentAdmin = await addOrganizationMember(fixture.organizationId, "reopen-dept-admin")
    for (const [userId, role] of [[fixture.member.id, "MEMBER"], [colleague.id, "MEMBER"], [departmentAdmin.id, "ADMIN"]] as const) {
      await client.organizations.setOrganizationUserDepartments({ handler: organization, userId, departments: [{ departmentId: created.id, role }] })
    }
    typeId = (await client.issueTypes.listIssueTypes({ handler: department })).data.find(type => !type.hasRequester)?.id ?? 0
    const { data: statuses } = await client.issueStatuses.listIssueStatuses({ handler: department })
    openId = statuses.find(status => status.kind === "OPEN")?.id ?? 0
    waitingId = statuses.find(status => status.kind === "WAITING")?.id ?? 0
    doneId = statuses.find(status => status.kind === "DONE")?.id ?? 0
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("moving between the open statuses stays open to everyone in the department", async() => {
    await loginAs(fixture.member.email)
    const { data: issue } = await client.issues.createIssue({ handler: department, title: "Back and forth", typeId, priority: "MEDIUM" })
    await loginAs(colleague.email)
    const handler = { targetIssueId: issue.id }
    assert.strictEqual((await client.issues.updateIssue({ handler, issueId: issue.id, statusId: waitingId })).status, 200)
    assert.strictEqual((await client.issues.updateIssue({ handler, issueId: issue.id, statusId: openId })).status, 200)
    assert.strictEqual((await client.issues.updateIssue({ handler, issueId: issue.id, statusId: doneId })).status, 200, "closing needs no reason")
  })

  void it("is refused to someone else in the department, with no change", async() => {
    await loginAs(fixture.member.email)
    const issue = await closedIssue("Not yours to reopen")
    await loginAs(colleague.email)
    const refused = await reopen(issue.id, "I think it's back")
    assert.strictEqual(refused.status, 403)
    const { data: detail } = await client.issues.getIssue({ handler: { targetIssueId: issue.id }, issueId: issue.id })
    assert.strictEqual(detail.status.kind, "DONE")
    assert.strictEqual(detail.messages.length, 0)
  })

  void it("needs a reason, kept as an internal note, and the issue is open again", async() => {
    await loginAs(fixture.member.email)
    const issue = await closedIssue("Printer jams again")
    assert.strictEqual((await reopen(issue.id)).status, 400, "no reason")
    assert.strictEqual((await reopen(issue.id, "   ")).status, 400, "a blank reason")

    const reopened = await reopen(issue.id, "  The customer called: it jams again.  ")
    assert.strictEqual(reopened.status, 200)
    assert.strictEqual(reopened.data.status.kind, "OPEN")
    assert.strictEqual(reopened.data.closedAt, null)
    const { data: detail } = await client.issues.getIssue({ handler: { targetIssueId: issue.id }, issueId: issue.id })
    assert.deepStrictEqual(detail.messages.map(message => [message.body, message.internal, message.author?.id]), [["The customer called: it jams again.", true, fixture.member.id]])
  })

  void it("its assignee, its creator, a department admin and an org admin can reopen it", async() => {
    // created by the member, assigned to the colleague
    await loginAs(fixture.member.email)
    const assigned = await closedIssue("Assigned to the colleague", colleague.id)
    await loginAs(colleague.email)
    assert.strictEqual((await reopen(assigned.id, "Not fixed")).status, 200, "the assignee")

    await loginAs(colleague.email)
    const forAdmin = await closedIssue("For the department admin")
    await loginAs(departmentAdmin.email)
    assert.strictEqual((await reopen(forAdmin.id, "Not fixed")).status, 200, "a department admin")

    await loginAs(colleague.email)
    const forOrgAdmin = await closedIssue("For the org admin")
    await loginAs(fixture.admin.email)
    assert.strictEqual((await reopen(forOrgAdmin.id, "Not fixed")).status, 200, "an org admin, outside the department")
  })
})
