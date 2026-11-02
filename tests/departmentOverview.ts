import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

void describe("department overview", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetDepartmentId: number }
  let typeId: number

  const createIssue = async(title: string, extra = {}) => {
    const { status, data } = await client.issues.createIssue({ handler, title, typeId, priority: "MEDIUM", ...extra })
    assert.strictEqual(status, 200, `createIssue "${title}"`)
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
    typeId = (await client.issueTypes.listIssueTypes({ handler })).data.find(type => !type.hasRequester)?.id ?? 0

    await loginAs(fixture.member.email)
    await createIssue("On time", { assigneeId: fixture.member.id, due: "2999-01-01" })
    await createIssue("Late", { assigneeId: fixture.member.id, due: "2020-01-01" })
    await createIssue("Later still", { due: "2019-06-01" })
    const done = await createIssue("Done and late", { assigneeId: fixture.member.id, due: "2020-01-01" })
    const doneStatus = (await client.issueStatuses.listIssueStatuses({ handler })).data.find(status => status.kind === "DONE")?.id ?? 0
    await client.issues.updateIssue({ handler, issueId: done.id, statusId: doneStatus })
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("getDepartmentOverview:200 types, team load and overdue work", async() => {
    await loginAs(fixture.member.email)
    const { status, data } = await client.issues.getDepartmentOverview({ handler })
    assert.strictEqual(status, 200)
    assert.strictEqual(data.openSinceYesterday, 3, "Done ones don't count")
    assert.deepStrictEqual(data.types.map(entry => [entry.type.id, entry.count]), [[typeId, 4]])
    assert.deepStrictEqual(data.teamLoad, [{ person: { id: fixture.member.id, name: data.teamLoad[0]?.person.name ?? "" }, open: 2, overdue: 1 }])
    assert.deepStrictEqual(data.overdue.map(issue => issue.title), ["Later still", "Late"], "most overdue first, Done ones left out")
    assert.strictEqual(data.overdue[0]?.assignee, null)
    assert.strictEqual(data.moreOverdue, 0)
  })

  void it("getDepartmentOverview: first replies on time, time to fix and SLA breaches", async() => {
    await loginAs(fixture.admin.email)
    const target = { firstResponseHours: 1, resolutionHours: 4 }
    await client.issueTypes.updateIssueType({ handler, typeId, slaEnabled: true, slaTargets: { URGENT: target, HIGH: target, MEDIUM: target, LOW: target } })
    await loginAs(fixture.member.email)
    const { data: listed } = await client.issues.listDepartmentIssues({ handler, nItems: 100 })
    const id = (title: string) => listed.items.find(issue => issue.title === title)?.id ?? 0
    // answered in 10 minutes (on time) and in 2 hours (late)
    await service("issues").update(id("On time"), { firstResponseMinutes: 10 })
    await service("issues").update(id("Late"), { firstResponseMinutes: 120 })
    // opened 2 hours ago, never answered: breaching its first response now
    await service("issues").update(id("Later still"), { openedAt: new Date(Date.now() - 2 * 60 * 60 * 1000) })

    const { data } = await client.issues.getDepartmentOverview({ handler })
    assert.strictEqual(data.firstReplyOnTime, 33, "two late out of three decided")
    assert.strictEqual(data.medianFixMinutes, 0, "closed as soon as it was opened")
    assert.strictEqual(data.medianFixDelta, null, "nothing closed the week before")
    assert.strictEqual(data.breachedCount, 1)
    assert.strictEqual(data.slaOnTime, 67, "one of the three open issues with SLA is breaching it")
    assert.deepStrictEqual(data.breached.map(issue => [issue.title, issue.target]), [["Later still", "FIRST_RESPONSE"]])
  })

  void it("getDepartmentOverview:403 outside the department", async() => {
    const outsider = await addOrganizationMember(fixture.organizationId, "overview-outsider")
    await loginAs(outsider.email)
    assert.strictEqual((await client.issues.getDepartmentOverview({ handler })).status, 403)
  })
})
