import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { ISSUE_CHANNEL, ISSUE_PRIORITY } from "$types/issues"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

void describe("issues across an organization", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let other: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetOrganizationId: number }
  let mine: { targetDepartmentId: number }
  let theirs: { targetDepartmentId: number }
  let colleague: { id: number, email: string }

  const setUpDepartment = async(name: string, memberId: number) => {
    const { data: department } = await client.departments.createDepartment({ handler, name, template: "SUPPORT" })
    await client.organizations.setOrganizationUserDepartments({
      handler,
      userId: memberId,
      departments: [{ departmentId: department.id, role: "MEMBER" }],
    })
    return { targetDepartmentId: department.id }
  }

  const createIssue = async(department: { targetDepartmentId: number }, title: string, priority: "MEDIUM" | "URGENT" = "MEDIUM") => {
    const { data: types } = await client.issueTypes.listIssueTypes({ handler: department })
    const typeId = types.find(type => !type.hasRequester)?.id ?? 0
    const { status, data } = await client.issues.createIssue({ handler: department, title, typeId, priority })
    assert.strictEqual(status, 200, `createIssue "${title}"`)
    return data
  }

  const titles = async(filters?: Parameters<typeof client.issues.listOrganizationIssues>[0]["filters"]) => {
    const { status, data } = await client.issues.listOrganizationIssues({ handler, nItems: 100, filters })
    assert.strictEqual(status, 200)
    return data.items.map(item => item.title).sort()
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    other = await createOrganizationFixture()
    handler = { targetOrganizationId: fixture.organizationId }
    colleague = await addOrganizationMember(fixture.organizationId, "org-list-colleague")

    await loginAs(fixture.admin.email)
    mine = await setUpDepartment("Support", fixture.member.id)
    theirs = await setUpDepartment("Development", colleague.id)

    await loginAs(fixture.member.email)
    await createIssue(mine, "Mine, medium")
    await createIssue(mine, "Mine, urgent", "URGENT")
    await loginAs(colleague.email)
    await createIssue(theirs, "Theirs")
    const shared = await createIssue(theirs, "Theirs, shared")
    await client.issues.shareIssue({ handler: theirs, issueId: shared.id, userId: fixture.member.id })

    await loginAs(other.admin.email)
    const { data: elsewhere } = await client.departments.createDepartment({
      handler: { targetOrganizationId: other.organizationId },
      name: "Elsewhere",
      template: "SUPPORT",
    })
    await createIssue({ targetDepartmentId: elsewhere.id }, "Another organization")
  })

  after(async() => {
    await fixture.cleanup()
    await other.cleanup()
    await postgresInstance.end()
  })

  void it("listOrganizationIssues:200 a member gets their departments and what was shared with them", async() => {
    await loginAs(fixture.member.email)
    assert.deepStrictEqual(await titles(), ["Mine, medium", "Mine, urgent", "Theirs, shared"])
  })

  void it("listOrganizationIssues:200 an organization admin gets every department, without being a member", async() => {
    await loginAs(fixture.admin.email)
    assert.deepStrictEqual(await titles(), ["Mine, medium", "Mine, urgent", "Theirs", "Theirs, shared"])
  })

  void it("listOrganizationIssues:200 filters narrow the scope, never widen it", async() => {
    await loginAs(fixture.member.email)
    assert.deepStrictEqual(
      await titles([{ field: "department", operator: "IS_ANY_OF", values: [String(mine.targetDepartmentId)] }]),
      ["Mine, medium", "Mine, urgent"],
    )
    assert.deepStrictEqual(
      await titles([{ field: "department", operator: "IS_ANY_OF", values: [String(theirs.targetDepartmentId)] }]),
      ["Theirs, shared"],
    )
    assert.deepStrictEqual(await titles([{ field: "priority", operator: "IS_ANY_OF", values: ["URGENT"] }]), ["Mine, urgent"])
  })

  void it("listOrganizationIssues:400 a filter that doesn't fit its field", async() => {
    await loginAs(fixture.member.email)
    const { status } = await client.issues.listOrganizationIssues({
      handler,
      filters: [{ field: "department", operator: "IS_ANY_OF", values: ["not-an-id"] }],
    })
    assert.strictEqual(status, 400)
  })

  void it("listOrganizationIssues:200 leaves out issues waiting for triage", async() => {
    await loginAs(fixture.admin.email)
    const { data: types } = await client.issueTypes.listIssueTypes({ handler: mine })
    const typeId = types.find(type => type.hasRequester)?.id ?? 0
    const { data: statuses } = await client.issueStatuses.listIssueStatuses({ handler: mine })
    const { data: field } = await client.customFields.createCustomField({ handler: mine, name: "Serial number", kind: "TEXT" })
    await client.issueTypes.setIssueTypeFields({ handler: mine, typeId, fields: [{ fieldId: field.id, required: true }] })
    await service("issues").insert({
      departmentId: mine.targetDepartmentId,
      number: 1000,
      title: "Waiting for triage",
      typeId,
      statusId: statuses.find(status => status.kind === "OPEN")?.id ?? 0,
      priority: ISSUE_PRIORITY.MEDIUM,
      channel: ISSUE_CHANNEL.PUBLIC_PAGE,
      requesterName: "Hotel Miramare",
    })
    assert.ok(!(await titles()).includes("Waiting for triage"))
  })

  void it("listOrganizationIssues:403 someone outside the organization", async() => {
    await loginAs(other.member.email)
    const { status } = await client.issues.listOrganizationIssues({ handler })
    assert.strictEqual(status, 403)
  })

  void it("listOrganizationIssues:403 a member blocked in the organization", async() => {
    await loginAs(fixture.admin.email)
    await client.organizations.updateOrganizationUser({ handler, userId: colleague.id, blocked: true })
    await loginAs(colleague.email)
    const { status } = await client.issues.listOrganizationIssues({ handler })
    assert.strictEqual(status, 403)
  })

  void it("listMyChecklistItems:200 filtered by the department and priority of the issue", async() => {
    await loginAs(fixture.member.email)
    const urgent = await createIssue(mine, "Urgent with an item", "URGENT")
    const medium = await createIssue(mine, "Medium with an item")
    for (const issue of [urgent, medium]) {
      await client.issues.createIssueChecklistItem({ handler: mine, issueId: issue.id, text: issue.title, assigneeId: fixture.member.id })
    }

    const { status, data } = await client.issues.listMyChecklistItems({
      filters: [
        { field: "department", operator: "IS_ANY_OF", values: [String(mine.targetDepartmentId)] },
        { field: "priority", operator: "IS_ANY_OF", values: ["URGENT"] },
      ],
    })
    assert.strictEqual(status, 200)
    assert.deepStrictEqual(data.items.map(item => item.issue.id), [urgent.id])
  })
})
