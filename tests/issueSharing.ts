import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

void describe("issue sharing", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetDepartmentId: number }
  let typeId: number
  let guest: { id: number, email: string }

  const createIssue = async(title: string) => {
    const { status, data } = await client.issues.createIssue({ handler, title, typeId, priority: "MEDIUM" })
    assert.strictEqual(status, 200, `createIssue "${title}"`)
    return data
  }

  const share = async(issueId: number, userId = guest.id) => {
    const { status, data } = await client.issues.shareIssue({ handler, issueId, userId })
    assert.strictEqual(status, 200)
    return data
  }

  /** Runs `check` signed in as the person the issue was shared with. */
  const asGuest = async(check: () => Promise<void>) => {
    await loginAs(guest.email)
    await check()
    await loginAs(fixture.member.email)
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name: "Sharing desk",
      template: "SUPPORT",
    })
    handler = { targetDepartmentId: department.id }
    await client.organizations.setOrganizationUserDepartments({
      handler: { targetOrganizationId: fixture.organizationId },
      userId: fixture.member.id,
      departments: [{ departmentId: department.id, role: "MEMBER" }],
    })
    typeId = (await client.issueTypes.listIssueTypes({ handler })).data.find(type => !type.hasRequester)?.id ?? 0
    guest = await addOrganizationMember(fixture.organizationId, "sharing-guest")
    await loginAs(fixture.member.email)
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("shareIssue:200 shows on the issue and lists, logged once however many times it's shared", async() => {
    const issue = await createIssue("Shared once")
    const { sharedWith } = await share(issue.id)
    assert.deepStrictEqual(sharedWith.map(person => person.id), [guest.id])
    await share(issue.id)

    const { data: detail } = await client.issues.getIssue({ handler, issueId: issue.id })
    assert.strictEqual(detail.access, "DEPARTMENT")
    assert.strictEqual(detail.sharedWith, 1)
    assert.deepStrictEqual(detail.sharedWithPeople.map(person => person.id), [guest.id])
    assert.strictEqual(detail.events.filter(event => event.kind === "SHARED").length, 1)
    assert.ok(detail.refs.people.some(person => person.id === guest.id))

    const { data: page } = await client.issues.listDepartmentIssues({ handler, nItems: 100 })
    assert.strictEqual(page.items.find(item => item.id === issue.id)?.sharedWith, 1)
  })

  void it("shareIssue:400 someone in the department, or outside the organization", async() => {
    const issue = await createIssue("Refused share")
    assert.strictEqual((await client.issues.shareIssue({ handler, issueId: issue.id, userId: fixture.member.id })).status, 400)

    const other = await createOrganizationFixture()
    await loginAs(fixture.member.email)
    assert.strictEqual((await client.issues.shareIssue({ handler, issueId: issue.id, userId: other.member.id })).status, 400)
    await other.cleanup()
    await loginAs(fixture.member.email)
  })

  void it("shareIssue:403 for someone it was shared with: they can't pass it on", async() => {
    const issue = await createIssue("No resharing")
    await share(issue.id)
    await asGuest(async() => {
      const { status } = await client.issues.shareIssue({ handler: { targetIssueId: issue.id }, issueId: issue.id, userId: guest.id })
      assert.strictEqual(status, 403)
    })
  })

  void it("listIssueShareCandidates:200 the organization, minus the department and who already has it", async() => {
    const issue = await createIssue("Candidates")
    const candidate = await addOrganizationMember(fixture.organizationId, "sharing-candidate")
    await share(issue.id)

    const { status, data } = await client.issues.listIssueShareCandidates({ handler, issueId: issue.id })
    assert.strictEqual(status, 200)
    const ids = data.map(person => person.id)
    assert.ok(ids.includes(candidate.id))
    assert.ok(!ids.includes(guest.id))
    assert.ok(!ids.includes(fixture.member.id))
  })

  void it("getIssue:200 for someone it was shared with, marked SHARED, internal notes included", async() => {
    const issue = await createIssue("Readable")
    await client.issues.postIssueMessage({ handler, issueId: issue.id, body: "Team only", internal: true })
    await share(issue.id)

    await asGuest(async() => {
      const { status, data } = await client.issues.getIssue({ handler: { targetIssueId: issue.id }, issueId: issue.id })
      assert.strictEqual(status, 200)
      assert.strictEqual(data.access, "SHARED")
      assert.deepStrictEqual(data.messages.map(message => message.body), ["Team only"])
    })
  })

  void it("getIssue:403 for another issue of the department, through the shared one's id", async() => {
    const shared = await createIssue("The shared one")
    const secret = await createIssue("The secret one")
    await share(shared.id)

    await asGuest(async() => {
      const direct = await client.issues.getIssue({ handler: { targetIssueId: secret.id }, issueId: secret.id })
      assert.strictEqual(direct.status, 403)
      const smuggled = await client.issues.getIssue({ handler: { targetIssueId: shared.id }, issueId: secret.id })
      assert.strictEqual(smuggled.status, 403)
      const posted = await client.issues.postIssueMessage({ handler: { targetIssueId: shared.id }, issueId: secret.id, body: "Hi", internal: false })
      assert.strictEqual(posted.status, 403)
    })
  })

  void it("postIssueMessage:200 for someone it was shared with; editing stays refused", async() => {
    const issue = await createIssue("Comment only")
    await share(issue.id)
    const target = { targetIssueId: issue.id }

    await asGuest(async() => {
      const posted = await client.issues.postIssueMessage({ handler: target, issueId: issue.id, body: "Thanks", internal: false })
      assert.strictEqual(posted.status, 200)
      assert.strictEqual((await client.issues.updateIssue({ handler: target, issueId: issue.id, priority: "HIGH" })).status, 403)
      assert.strictEqual((await client.issues.createIssueChecklistItem({ handler: target, issueId: issue.id, text: "Nope" })).status, 403)
      assert.strictEqual((await client.issues.listDepartmentIssues({ handler })).status, 403)
    })
  })

  void it("getIssueAttachmentDownloadUrl:404 a file of another issue of the department", async() => {
    const shared = await createIssue("Shared, with no file")
    const secret = await createIssue("Secret, with a file")
    const content = "secret"
    const { data: created } = await client.issues.createIssueAttachment({
      handler,
      issueId: secret.id,
      fileName: "secret.txt",
      mimeType: "text/plain",
      size: Buffer.byteLength(content),
    })
    await fetch(created.uploadUrl, { method: "PUT", headers: { "Content-Type": "text/plain" }, body: content })
    await client.issues.confirmIssueAttachmentUpload({ handler, attachmentId: created.attachment.id })
    await client.issues.postIssueMessage({ handler, issueId: secret.id, body: "File", internal: true, attachmentIds: [created.attachment.id] })
    await share(shared.id)

    await asGuest(async() => {
      const { status } = await client.issues.getIssueAttachmentDownloadUrl({ handler: { targetIssueId: shared.id }, attachmentId: created.attachment.id })
      assert.strictEqual(status, 404)
    })
  })

  void it("unshareIssue:200 takes the access back, logged", async() => {
    const issue = await createIssue("Taken back")
    await share(issue.id)
    const { status, data } = await client.issues.unshareIssue({ handler, issueId: issue.id, userId: guest.id })
    assert.strictEqual(status, 200)
    assert.deepStrictEqual(data.sharedWith, [])

    const { data: detail } = await client.issues.getIssue({ handler, issueId: issue.id })
    assert.strictEqual(detail.events.filter(event => event.kind === "UNSHARED").length, 1)

    await asGuest(async() => {
      const { status: read } = await client.issues.getIssue({ handler: { targetIssueId: issue.id }, issueId: issue.id })
      assert.strictEqual(read, 403)
    })
  })

  void it("unshareIssue:404 someone it isn't shared with", async() => {
    const issue = await createIssue("Never shared")
    const { status } = await client.issues.unshareIssue({ handler, issueId: issue.id, userId: guest.id })
    assert.strictEqual(status, 404)
  })

  void it("listMySharedIssues:200 what's shared with me, newest first, until I'm blocked in the organization", async() => {
    const issue = await createIssue("Shared with a person to block")
    const person = await addOrganizationMember(fixture.organizationId, "sharing-blocked")
    await share(issue.id, person.id)

    await loginAs(person.email)
    const { status, data } = await client.issues.listMySharedIssues({ nItems: 100 })
    assert.strictEqual(status, 200)
    assert.strictEqual(data.items[0]?.issue.id, issue.id)
    assert.strictEqual(data.items[0]?.sharedBy?.id, fixture.member.id)

    const [membership] = await service("organizationUsers").list({ where: { organizationId: fixture.organizationId, userId: person.id }, limit: 1 })
    await service("organizationUsers").update(membership?.id ?? 0, { blocked: true })
    assert.deepStrictEqual((await client.issues.listMySharedIssues({ nItems: 100 })).data.items, [])
    const { status: read } = await client.issues.getIssue({ handler: { targetIssueId: issue.id }, issueId: issue.id })
    assert.strictEqual(read, 403)
    await loginAs(fixture.member.email)
  })
})
