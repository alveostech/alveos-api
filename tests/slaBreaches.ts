import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { notifySlaBreaches } from "$jobs/slaBreaches"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { latestEmailTo } from "./_mailhog"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

const HOUR_MS = 60 * 60 * 1000
const target = { firstResponseHours: 2, resolutionHours: 8 }
const SLA_TARGETS = { URGENT: target, HIGH: target, MEDIUM: target, LOW: target }

void describe("SLA breaches job", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetDepartmentId: number }
  let departmentAdmin: { id: number, email: string }
  let typeId: number
  let waitingStatusId: number

  const createIssue = async(title: string, assigneeId: number | null) => {
    await loginAs(fixture.member.email)
    const { status, data } = await client.issues.createIssue({ handler, title, typeId, priority: "MEDIUM", assigneeId })
    assert.strictEqual(status, 200, `createIssue "${title}"`)
    return data
  }

  // three hours from now, the two-hour first-response target is breached; the dev server's own job, running on the real clock, isn't there yet
  const later = () => new Date(Date.now() + 3 * HOUR_MS)

  before(async() => {
    fixture = await createOrganizationFixture()
    departmentAdmin = await addOrganizationMember(fixture.organizationId, "sla-admin")
    const organization = { targetOrganizationId: fixture.organizationId }
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({ handler: organization, name: "Support", template: "SUPPORT" })
    handler = { targetDepartmentId: department.id }
    const join = (userId: number, role: "ADMIN" | "MEMBER") =>
      client.organizations.setOrganizationUserDepartments({ handler: organization, userId, departments: [{ departmentId: department.id, role }] })
    await join(fixture.member.id, "MEMBER")
    await join(departmentAdmin.id, "ADMIN")
    typeId = (await client.issueTypes.listIssueTypes({ handler })).data.find(type => !type.hasRequester)?.id ?? 0
    await client.issueTypes.updateIssueType({ handler, typeId, slaEnabled: true, slaTargets: SLA_TARGETS })
    waitingStatusId = (await client.issueStatuses.listIssueStatuses({ handler })).data.find(status => status.kind === "WAITING")?.id ?? 0
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("tells the assignee once, when the first response is late", async() => {
    const issue = await createIssue("Nobody answered yet", fixture.member.id)
    await notifySlaBreaches(later())

    const email = await latestEmailTo(fixture.member.email)
    assert.strictEqual(email?.subject, `SLA breached: ${issue.key} Nobody answered yet`)
    assert.ok(email.body.includes("first-response target") && email.body.includes(`/dashboard/issues/${issue.id}`))
    const notifiedAt = (await service("issues").getOrFail(issue.id)).firstResponseBreachNotifiedAt
    assert.ok(notifiedAt)

    await notifySlaBreaches(later())
    assert.deepStrictEqual((await service("issues").getOrFail(issue.id)).firstResponseBreachNotifiedAt, notifiedAt, "not twice")
  })

  void it("tells the department's admins when nobody is assigned", async() => {
    const issue = await createIssue("Unassigned and late", null)
    await notifySlaBreaches(later())
    const email = await latestEmailTo(departmentAdmin.email)
    assert.strictEqual(email?.subject, `SLA breached: ${issue.key} Unassigned and late`)
    assert.ok(email.body.includes("Nobody is assigned"))
  })

  void it("a paused clock doesn't breach", async() => {
    const issue = await createIssue("Waiting on the customer", fixture.member.id)
    await client.issues.updateIssue({ handler, issueId: issue.id, statusId: waitingStatusId })
    await notifySlaBreaches(later())
    assert.strictEqual((await service("issues").getOrFail(issue.id)).firstResponseBreachNotifiedAt, null)
  })
})
