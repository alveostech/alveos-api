import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

void describe("issue views", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetDepartmentId: number }
  let colleague: { id: number, email: string }

  const view = (name: string, shared = false) => ({
    handler,
    name,
    layout: "LIST" as const,
    filters: [{ field: "priority", operator: "IS_ANY_OF" as const, values: ["HIGH"] }],
    hiddenStatusIds: [],
    shared,
  })

  const visibleNames = async(email: string) => {
    await loginAs(email)
    const { status, data } = await client.issueViews.listIssueViews({ handler })
    assert.strictEqual(status, 200)
    return data.map(item => item.name)
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    colleague = await addOrganizationMember(fixture.organizationId, "views-colleague")
    const organization = { targetOrganizationId: fixture.organizationId }

    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({ handler: organization, name: "Support", template: "SUPPORT" })
    handler = { targetDepartmentId: department.id }
    for (const person of [fixture.member, colleague]) {
      await client.organizations.setOrganizationUserDepartments({
        handler: organization,
        userId: person.id,
        departments: [{ departmentId: department.id, role: "MEMBER" }],
      })
    }
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("createIssueView:200 a private view only its owner sees", async() => {
    await loginAs(fixture.member.email)
    const { status, data } = await client.issueViews.createIssueView(view("  Mine  "))
    assert.strictEqual(status, 200)
    assert.strictEqual(data.name, "Mine")
    assert.strictEqual(data.canManage, true)
    assert.deepStrictEqual(data.filters, view("").filters)

    assert.ok((await visibleNames(fixture.member.email)).includes("Mine"))
    assert.ok(!(await visibleNames(colleague.email)).includes("Mine"))
    const { status: deleteStatus } = await client.issueViews.deleteIssueView({ handler, viewId: data.id })
    assert.strictEqual(deleteStatus, 404, "someone else's private view doesn't exist for them")
  })

  void it("a shared view: everyone sees it, its owner and the department's admins manage it", async() => {
    await loginAs(fixture.member.email)
    const { data: shared } = await client.issueViews.createIssueView(view("Urgent", true))

    await loginAs(colleague.email)
    const listed = (await client.issueViews.listIssueViews({ handler })).data.find(item => item.id === shared.id)
    assert.strictEqual(listed?.canManage, false)
    const refused = await client.issueViews.updateIssueView({ handler, viewId: shared.id, name: "Mine now" })
    assert.strictEqual(refused.status, 403)

    // an org admin inherits the department's admin role
    await loginAs(fixture.admin.email)
    const renamed = await client.issueViews.updateIssueView({ handler, viewId: shared.id, name: "Urgent work", layout: "BOARD" })
    assert.strictEqual(renamed.status, 200)
    assert.strictEqual(renamed.data.name, "Urgent work")
    assert.strictEqual(renamed.data.layout, "BOARD")
    assert.deepStrictEqual(renamed.data.filters, view("").filters, "what wasn't sent stays")

    const deleted = await client.issueViews.deleteIssueView({ handler, viewId: shared.id })
    assert.strictEqual(deleted.status, 200)
    assert.ok(!(await visibleNames(fixture.member.email)).includes("Urgent work"))
  })

  void it("createIssueView:400 a filter the department's issues don't take", async() => {
    await loginAs(fixture.member.email)
    const otherField = await client.issueViews.createIssueView({ ...view("Other field"), filters: [{ field: "custom:999999", operator: "IS_ANY_OF", values: ["1"] }] })
    assert.strictEqual(otherField.status, 400)
    const badValue = await client.issueViews.createIssueView({ ...view("Bad value"), filters: [{ field: "priority", operator: "BEFORE", values: ["2026-01-01"] }] })
    assert.strictEqual(badValue.status, 400)
  })

  void it("listIssueViews:403 outside the department", async() => {
    const outsider = await addOrganizationMember(fixture.organizationId, "views-outsider")
    await loginAs(outsider.email)
    const { status } = await client.issueViews.listIssueViews({ handler })
    assert.strictEqual(status, 403)
  })
})
