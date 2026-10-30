import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { ISSUE_CHANNEL, ISSUE_PRIORITY } from "$types/issues"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

void describe("issue triage", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetDepartmentId: number }
  let typeId: number
  let openStatusId: number
  let doneStatusId: number
  let fieldId: number
  let nextNumber = 1000

  /** A customer issue with nothing filled in: the public page doesn't exist yet, so it goes straight in. */
  const customerIssue = async(title: string, channel = ISSUE_CHANNEL.PUBLIC_PAGE) => {
    const issue = await service("issues").insert({
      departmentId: handler.targetDepartmentId,
      number: nextNumber++,
      title,
      typeId,
      statusId: openStatusId,
      priority: ISSUE_PRIORITY.MEDIUM,
      channel,
      requesterName: "Hotel Miramare",
    })
    return issue.id
  }

  const boardTitles = async() => {
    const { data } = await client.issues.listDepartmentIssues({ handler, nItems: 100 })
    return data.items.map(item => item.title)
  }

  const triageTitles = async() => {
    const { status, data } = await client.issues.listMyTriageIssues({ nItems: 100 })
    assert.strictEqual(status, 200)
    return data.items.map(item => item.title)
  }

  const triageCount = async() => (await client.issues.countDepartmentTriageIssues({ handler })).data.count

  before(async() => {
    fixture = await createOrganizationFixture()
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name: "Triage desk",
      template: "SUPPORT",
    })
    handler = { targetDepartmentId: department.id }
    await client.organizations.setOrganizationUserDepartments({
      handler: { targetOrganizationId: fixture.organizationId },
      userId: fixture.member.id,
      departments: [{ departmentId: department.id, role: "MEMBER" }],
    })
    typeId = (await client.issueTypes.listIssueTypes({ handler })).data.find(type => type.hasRequester)?.id ?? 0
    const { data: statuses } = await client.issueStatuses.listIssueStatuses({ handler })
    openStatusId = statuses.find(status => status.kind === "OPEN")?.id ?? 0
    doneStatusId = statuses.find(status => status.kind === "DONE")?.id ?? 0
    const { data: field } = await client.customFields.createCustomField({ handler, name: "Serial number", kind: "TEXT" })
    fieldId = field.id
    await client.issueTypes.setIssueTypeFields({ handler, typeId, fields: [{ fieldId, required: true }] })
    await loginAs(fixture.member.email)
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("listMyTriageIssues:200 a customer issue missing a required field waits off the board, with what's missing", async() => {
    await customerIssue("Leaks from the bottom")

    assert.ok((await triageTitles()).includes("Leaks from the bottom"))
    assert.ok(!(await boardTitles()).includes("Leaks from the bottom"))
    assert.strictEqual(await triageCount(), 1)

    const { data } = await client.issues.listMyTriageIssues({ nItems: 100 })
    assert.deepStrictEqual(data.items.find(item => item.title === "Leaks from the bottom")?.missingFields, ["Serial number"])
  })

  void it("setIssueFieldValue:200 filling the field in moves the issue onto the board", async() => {
    const issueId = await customerIssue("Burnt coffee")
    await client.issues.setIssueFieldValue({ handler: { targetIssueId: issueId }, issueId, fieldId, value: "SN-9" })

    assert.ok(!(await triageTitles()).includes("Burnt coffee"))
    assert.ok((await boardTitles()).includes("Burnt coffee"))
  })

  void it("an email issue waits too; a closed one doesn't", async() => {
    await customerIssue("From email", ISSUE_CHANNEL.EMAIL)
    const closed = await customerIssue("Closed customer issue")
    await client.issues.updateIssue({ handler, issueId: closed, statusId: doneStatusId })

    const titles = await triageTitles()
    assert.ok(titles.includes("From email"))
    assert.ok(!titles.includes("Closed customer issue"))
  })

  void it("an internal issue never waits, even when a field becomes required later", async() => {
    await loginAs(fixture.admin.email)
    const { data: types } = await client.issueTypes.listIssueTypes({ handler })
    const internalType = types.find(type => !type.hasRequester)?.id ?? 0
    const { status, data: issue } = await client.issues.createIssue({ handler, title: "Older internal issue", typeId: internalType, priority: "LOW" })
    assert.strictEqual(status, 200)
    await client.issueTypes.setIssueTypeFields({ handler, typeId: internalType, fields: [{ fieldId, required: true }] })

    assert.ok((await boardTitles()).includes(issue.title))
    assert.ok(!(await triageTitles()).includes(issue.title))
    await client.issueTypes.setIssueTypeFields({ handler, typeId: internalType, fields: [] })
    await loginAs(fixture.member.email)
  })

  void it("an archived required field no longer holds an issue back", async() => {
    await loginAs(fixture.admin.email)
    const { data: field } = await client.customFields.createCustomField({ handler, name: "Warranty code", kind: "TEXT" })
    await client.issueTypes.setIssueTypeFields({ handler, typeId, fields: [{ fieldId: field.id, required: true }] })
    await customerIssue("Only the archived field")
    assert.ok((await triageTitles()).length > 0)

    await client.customFields.updateCustomField({ handler, fieldId: field.id, archived: true })
    await client.issueTypes.setIssueTypeFields({ handler, typeId, fields: [{ fieldId, required: true }] })
    await client.customFields.updateCustomField({ handler, fieldId, archived: true })
    assert.deepStrictEqual(await triageTitles(), [])

    await client.customFields.updateCustomField({ handler, fieldId, archived: false })
    await client.issueTypes.setIssueTypeFields({ handler, typeId, fields: [{ fieldId, required: true }] })
    await loginAs(fixture.member.email)
  })

  void it("listMyTriageIssues:200 leaves out departments I don't belong to", async() => {
    const stranger = await addOrganizationMember(fixture.organizationId, "triage-stranger")
    await loginAs(stranger.email)
    assert.deepStrictEqual(await triageTitles(), [])
    await loginAs(fixture.member.email)
  })

  void it("countDepartmentTriageIssues:403 outside the department", async() => {
    const stranger = await addOrganizationMember(fixture.organizationId, "triage-outsider")
    await loginAs(stranger.email)
    assert.strictEqual((await client.issues.countDepartmentTriageIssues({ handler })).status, 403)
    await loginAs(fixture.member.email)
  })
})
