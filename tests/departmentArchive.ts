import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { createOrganizationFixture, loginAs } from "./_fixtures"

void describe("archived departments", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let organization: { targetOrganizationId: number }

  /** A department with the fixture's member in it, one issue, and its type. */
  const departmentWithIssue = async(name: string) => {
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({ handler: organization, name, template: "SUPPORT" })
    await client.organizations.setOrganizationUserDepartments({
      handler: organization,
      userId: fixture.member.id,
      departments: [{ departmentId: department.id, role: "MEMBER" }],
    })
    const handler = { targetDepartmentId: department.id }
    const typeId = (await client.issueTypes.listIssueTypes({ handler })).data.find(type => !type.hasRequester)?.id ?? 0
    const { data: issue } = await client.issues.createIssue({ handler, title: `In ${name}`, typeId, priority: "MEDIUM" })
    return { department, handler, typeId, issue }
  }

  const archive = (departmentId: number) => client.departments.archiveDepartment({ handler: organization, departmentId })
  const restore = (departmentId: number) => client.departments.restoreDepartment({ handler: organization, departmentId })

  before(async() => {
    fixture = await createOrganizationFixture()
    organization = { targetOrganizationId: fixture.organizationId }
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("is archived and restored by org admins only", async() => {
    const { department } = await departmentWithIssue("Archive rights")
    await loginAs(fixture.member.email)
    assert.strictEqual((await archive(department.id)).status, 403)

    await loginAs(fixture.admin.email)
    const archived = await archive(department.id)
    assert.strictEqual(archived.status, 200)
    assert.ok(archived.data.archivedAt)
    assert.strictEqual(archived.data.archivedById, fixture.admin.id)
    assert.strictEqual((await archive(department.id)).data.archivedAt, archived.data.archivedAt, "archiving again changes nothing")

    await loginAs(fixture.member.email)
    assert.strictEqual((await restore(department.id)).status, 403)
    await loginAs(fixture.admin.email)
    const restored = await restore(department.id)
    assert.strictEqual(restored.data.archivedAt, null)
  })

  void it("leaves the listings: the organization's departments, the person's, the organization's issues", async() => {
    const { department, issue } = await departmentWithIssue("Out of sight")
    await archive(department.id)

    const active = await client.departments.listOrganizationDepartments({ handler: organization, nItems: 100 })
    assert.ok(!active.data.items.some(({ id }) => id === department.id))
    const archivedList = await client.departments.listOrganizationDepartments({ handler: organization, nItems: 100, archived: true })
    assert.ok(archivedList.data.items.some(({ id }) => id === department.id))

    await loginAs(fixture.member.email)
    const me = await client.auth.me({})
    const mine = me.data.organizationUsers.find(({ organizationId }) => organizationId === fixture.organizationId)
    assert.ok(!mine?.departmentUsers.some(({ departmentId }) => departmentId === department.id))
    const issues = await client.issues.listOrganizationIssues({ handler: organization, nItems: 100 })
    assert.ok(!issues.data.items.some(({ id }) => id === issue.id))

    await loginAs(fixture.admin.email)
    await restore(department.id)
  })

  void it("is read-only: its issues are read, not changed, and it takes no new ones", async() => {
    const { department, handler, typeId, issue } = await departmentWithIssue("Read only")
    const { data: other } = await client.departments.createDepartment({ handler: organization, name: "Still open", template: "SUPPORT" })
    const otherTypeId = (await client.issueTypes.listIssueTypes({ handler: { targetDepartmentId: other.id } })).data[0]?.id ?? 0
    const { data: elsewhere } = await client.issues.createIssue({ handler: { targetDepartmentId: other.id }, title: "Elsewhere", typeId: otherTypeId, priority: "LOW" })
    await archive(department.id)

    await loginAs(fixture.member.email)
    const onIssue = { targetIssueId: issue.id }
    assert.strictEqual((await client.issues.getIssue({ handler: onIssue, issueId: issue.id })).status, 200)
    assert.strictEqual((await client.issues.listDepartmentIssues({ handler })).status, 200)
    assert.strictEqual((await client.issues.updateIssue({ handler: onIssue, issueId: issue.id, priority: "HIGH" })).status, 409)
    assert.strictEqual((await client.issues.postIssueMessage({ handler: onIssue, issueId: issue.id, body: "Hi", internal: true })).status, 409)
    assert.strictEqual((await client.issues.createIssue({ handler, title: "New", typeId, priority: "LOW" })).status, 409)

    // nor does it take issues from elsewhere
    await loginAs(fixture.admin.email)
    const transfer = await client.issues.transferIssue({ handler: { targetIssueId: elsewhere.id }, issueId: elsewhere.id, toDepartmentId: department.id, typeId })
    assert.strictEqual(transfer.status, 400)

    await restore(department.id)
    await loginAs(fixture.member.email)
    assert.strictEqual((await client.issues.updateIssue({ handler: onIssue, issueId: issue.id, priority: "HIGH" })).status, 200, "editable again once restored")
  })

  void it("is deleted only once archived, with its issues", async() => {
    const { department, issue } = await departmentWithIssue("To delete")
    assert.strictEqual((await client.departments.deleteDepartment({ handler: organization, departmentId: department.id })).status, 409)

    await archive(department.id)
    await loginAs(fixture.member.email)
    assert.strictEqual((await client.departments.deleteDepartment({ handler: organization, departmentId: department.id })).status, 403)
    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.departments.deleteDepartment({ handler: organization, departmentId: department.id })).status, 200)
    assert.strictEqual(await service("issues").get(issue.id), null, "its issues go with it")
  })
})
