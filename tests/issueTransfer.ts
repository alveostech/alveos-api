import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

void describe("issue transfer", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let from: { targetDepartmentId: number }
  let to: { targetDepartmentId: number }
  let fromTypeId: number
  let toTypeId: number
  let both: { id: number, email: string }
  let toMember: { id: number, email: string }

  const createDepartment = async(name: string) => {
    const { data } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name,
      template: "SUPPORT",
    })
    return data
  }

  const place = (userId: number, departmentIds: number[]) => client.organizations.setOrganizationUserDepartments({
    handler: { targetOrganizationId: fixture.organizationId },
    userId,
    departments: departmentIds.map(departmentId => ({ departmentId, role: "MEMBER" as const })),
  })

  const createIssue = async(title: string, details: { assigneeId?: number } = {}) => {
    const { status, data } = await client.issues.createIssue({ handler: from, title, typeId: fromTypeId, priority: "MEDIUM", ...details })
    assert.strictEqual(status, 200, `createIssue "${title}"`)
    return data
  }

  const move = (issueId: number) => client.issues.transferIssue({
    handler: { targetIssueId: issueId },
    issueId,
    toDepartmentId: to.targetDepartmentId,
    typeId: toTypeId,
  })

  before(async() => {
    fixture = await createOrganizationFixture()
    await loginAs(fixture.admin.email)
    const source = await createDepartment("Transfer support")
    const target = await createDepartment("Transfer engineering")
    from = { targetDepartmentId: source.id }
    to = { targetDepartmentId: target.id }
    await place(fixture.member.id, [source.id])
    both = await addOrganizationMember(fixture.organizationId, "transfer-both")
    await place(both.id, [source.id, target.id])
    toMember = await addOrganizationMember(fixture.organizationId, "transfer-target")
    await place(toMember.id, [target.id])
    fromTypeId = (await client.issueTypes.listIssueTypes({ handler: from })).data.find(type => !type.hasRequester)?.id ?? 0
    toTypeId = (await client.issueTypes.listIssueTypes({ handler: to })).data.find(type => !type.hasRequester)?.id ?? 0
    await loginAs(fixture.member.email)
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("listIssueTransferTargets:200 the organization's other departments, with their types", async() => {
    const issue = await createIssue("Where to")
    const { status, data } = await client.issues.listIssueTransferTargets({ handler: { targetIssueId: issue.id }, issueId: issue.id })
    assert.strictEqual(status, 200)
    assert.deepStrictEqual(data.map(department => department.id), [to.targetDepartmentId])
    assert.ok(data[0]?.issueTypes.some(type => type.id === toTypeId))
  })

  void it("transferIssue:200 renumbers it, picks a status of the same kind, logs it; the old department loses it", async() => {
    const issue = await createIssue("Moves across")
    const { status, data } = await move(issue.id)
    assert.strictEqual(status, 200)
    assert.strictEqual(data.department.id, to.targetDepartmentId)
    assert.strictEqual(data.type.id, toTypeId)
    assert.strictEqual(data.status.kind, issue.status.kind)
    assert.notStrictEqual(data.key, issue.key)

    assert.strictEqual((await client.issues.getIssue({ handler: { targetIssueId: issue.id }, issueId: issue.id })).status, 403)

    await loginAs(toMember.email)
    const { data: detail } = await client.issues.getIssue({ handler: { targetIssueId: issue.id }, issueId: issue.id })
    const [moved] = detail.events.filter(event => event.kind === "DEPARTMENT_CHANGED")
    assert.strictEqual(moved?.payload.fromKey, issue.key)
    assert.deepStrictEqual(detail.refs.departments.map(department => department.id).sort(), [from.targetDepartmentId, to.targetDepartmentId].sort())
    await loginAs(fixture.member.email)
  })

  void it("transferIssue:200 keeps an assignee who's in both departments, clears the others and stale checklist owners", async() => {
    const kept = await createIssue("Assignee stays", { assigneeId: both.id })
    assert.strictEqual((await move(kept.id)).data.assignee?.id, both.id)

    const cleared = await createIssue("Assignee goes", { assigneeId: fixture.member.id })
    await client.issues.createIssueChecklistItem({ handler: from, issueId: cleared.id, text: "Stale owner", assigneeId: fixture.member.id })
    await client.issues.createIssueChecklistItem({ handler: from, issueId: cleared.id, text: "Good owner", assigneeId: both.id })
    assert.strictEqual((await move(cleared.id)).data.assignee, null)

    await loginAs(both.email)
    const { data: detail } = await client.issues.getIssue({ handler: to, issueId: cleared.id })
    assert.deepStrictEqual(detail.checklistItems.map(item => item.assignee?.id ?? null), [null, both.id])
    await loginAs(fixture.member.email)
  })

  void it("transferIssue:200 drops custom field values, which no longer count as in use", async() => {
    await loginAs(fixture.admin.email)
    const { data: field } = await client.customFields.createCustomField({ handler: from, name: "Old department field", kind: "TEXT" })
    await client.issueTypes.setIssueTypeFields({ handler: from, typeId: fromTypeId, fields: [{ fieldId: field.id, required: false }] })
    const issue = await createIssue("Field goes")
    await client.issues.setIssueFieldValue({ handler: from, issueId: issue.id, fieldId: field.id, value: "Gone" })
    await client.issueTypes.setIssueTypeFields({ handler: from, typeId: fromTypeId, fields: [] })

    assert.strictEqual((await move(issue.id)).status, 200)
    assert.strictEqual((await client.customFields.listCustomFields({ handler: from })).data.find(current => current.id === field.id)?.issueCount, 0)
    await loginAs(fixture.member.email)
  })

  void it("transferIssue:200 keeps shares, except for people now in the department", async() => {
    const stays = await addOrganizationMember(fixture.organizationId, "transfer-shared")
    const issue = await createIssue("Shared and moved")
    await client.issues.shareIssue({ handler: from, issueId: issue.id, userId: stays.id })
    await client.issues.shareIssue({ handler: from, issueId: issue.id, userId: toMember.id })

    assert.strictEqual((await move(issue.id)).data.sharedWith, 1)
    await loginAs(stays.email)
    assert.strictEqual((await client.issues.getIssue({ handler: { targetIssueId: issue.id }, issueId: issue.id })).status, 200)
    await loginAs(fixture.member.email)
  })

  void it("transferIssue:400 the same department, a type of another department, or another organization", async() => {
    const issue = await createIssue("Refused moves")
    const handler = { targetIssueId: issue.id }
    const same = await client.issues.transferIssue({ handler, issueId: issue.id, toDepartmentId: from.targetDepartmentId, typeId: fromTypeId })
    assert.strictEqual(same.status, 400)
    const wrongType = await client.issues.transferIssue({ handler, issueId: issue.id, toDepartmentId: to.targetDepartmentId, typeId: fromTypeId })
    assert.strictEqual(wrongType.status, 400)

    const other = await createOrganizationFixture()
    await loginAs(other.admin.email)
    const { data: elsewhere } = await client.departments.createDepartment({
      handler: { targetOrganizationId: other.organizationId },
      name: "Elsewhere",
      template: "SUPPORT",
    })
    const { data: types } = await client.issueTypes.listIssueTypes({ handler: { targetDepartmentId: elsewhere.id } })
    await loginAs(fixture.member.email)
    const foreign = await client.issues.transferIssue({ handler, issueId: issue.id, toDepartmentId: elsewhere.id, typeId: types[0]?.id ?? 0 })
    assert.strictEqual(foreign.status, 400)
    await other.cleanup()
    await loginAs(fixture.member.email)
  })

  void it("transferIssue:403 for someone it was only shared with", async() => {
    const issue = await createIssue("Not theirs to move")
    await client.issues.shareIssue({ handler: from, issueId: issue.id, userId: toMember.id })
    await loginAs(toMember.email)
    assert.strictEqual((await move(issue.id)).status, 403)
    await loginAs(fixture.member.email)
  })
})
