import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

void describe("issue counts in the people and department listings", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let organization: { targetOrganizationId: number }
  let support: { targetDepartmentId: number }
  let development: { targetDepartmentId: number }
  let developer: { id: number, email: string }

  const createIssue = async(department: { targetDepartmentId: number }, title: string, extra = {}) => {
    const typeId = (await client.issueTypes.listIssueTypes({ handler: department })).data.find(type => !type.hasRequester)?.id ?? 0
    const { status, data } = await client.issues.createIssue({ handler: department, title, typeId, priority: "MEDIUM", ...extra })
    assert.strictEqual(status, 200, `createIssue "${title}"`)
    return data
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    organization = { targetOrganizationId: fixture.organizationId }
    developer = await addOrganizationMember(fixture.organizationId, "counts-developer")

    await loginAs(fixture.admin.email)
    const created = async(name: string) => {
      const { data } = await client.departments.createDepartment({ handler: organization, name, template: "SUPPORT" })
      return { targetDepartmentId: data.id }
    }
    support = await created("Support")
    development = await created("Development")
    const join = (userId: number, departmentId: number) =>
      client.organizations.setOrganizationUserDepartments({ handler: organization, userId, departments: [{ departmentId, role: "MEMBER" }] })
    await join(fixture.member.id, support.targetDepartmentId)
    await join(developer.id, development.targetDepartmentId)

    // two open issues for the member in Support, and one Done
    await loginAs(fixture.member.email)
    await createIssue(support, "Open one", { assigneeId: fixture.member.id })
    await createIssue(support, "Open two", { assigneeId: fixture.member.id })
    const done = await createIssue(support, "Done one", { assigneeId: fixture.member.id })
    const doneStatus = (await client.issueStatuses.listIssueStatuses({ handler: support })).data.find(status => status.kind === "DONE")?.id ?? 0
    await client.issues.updateIssue({ handler: support, issueId: done.id, statusId: doneStatus })

    // and one issue of Development shared with them
    await loginAs(developer.email)
    const shared = await createIssue(development, "Shared one")
    assert.strictEqual((await client.issues.shareIssue({ handler: development, issueId: shared.id, userId: fixture.member.id })).status, 200)
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("listDepartmentUsers: open issues assigned in the department", async() => {
    await loginAs(fixture.admin.email)
    const { data } = await client.departments.listDepartmentUsers({ handler: support })
    assert.strictEqual(data.items.find(user => user.id === fixture.member.id)?.openIssueCount, 2)
  })

  void it("listOrganizationUsers: open issues and what's shared with them, per department", async() => {
    await loginAs(fixture.admin.email)
    const { data } = await client.organizations.listOrganizationUsers({ handler: organization })
    const member = data.items.find(user => user.id === fixture.member.id)
    assert.strictEqual(member?.openIssueCount, 2)
    assert.deepStrictEqual(member.sharedIssues, [{ department: { id: development.targetDepartmentId, name: "Development" }, count: 1 }])
    const other = data.items.find(user => user.id === developer.id)
    assert.strictEqual(other?.openIssueCount, 0)
    assert.deepStrictEqual(other.sharedIssues, [])
  })

  void it("listOrganizationDepartments: open and total issues per department", async() => {
    await loginAs(fixture.admin.email)
    const { data } = await client.departments.listOrganizationDepartments({ handler: organization })
    const counts = (id: number) => data.items.find(department => department.id === id)?.issueCounts
    assert.deepStrictEqual(counts(support.targetDepartmentId), { open: 2, total: 3 })
    assert.deepStrictEqual(counts(development.targetDepartmentId), { open: 1, total: 1 })
  })
})
