import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

void describe("issue conversation", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetDepartmentId: number }
  let typeId: number
  let outsider: { id: number, email: string }

  const createIssue = async(title: string) => {
    const { status, data } = await client.issues.createIssue({ handler, title, typeId, priority: "MEDIUM" })
    assert.strictEqual(status, 200, `createIssue "${title}"`)
    return data
  }

  /** Creates an attachment, PUTs `content` to its upload URL and, unless told not to, confirms it. */
  const upload = async(issueId: number, content: string, confirm = true) => {
    const created = await client.issues.createIssueAttachment({
      handler,
      issueId,
      fileName: "notes.txt",
      mimeType: "text/plain",
      size: Buffer.byteLength(content),
    })
    assert.strictEqual(created.status, 200)
    const put = await fetch(created.data.uploadUrl, { method: "PUT", headers: { "Content-Type": "text/plain" }, body: content })
    assert.ok(put.ok, "upload to the presigned URL")
    if (confirm) {
      const confirmed = await client.issues.confirmIssueAttachmentUpload({ handler, attachmentId: created.data.attachment.id })
      assert.strictEqual(confirmed.status, 200)
    }
    return created.data.attachment
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name: "Conversation desk",
      template: "SUPPORT",
    })
    handler = { targetDepartmentId: department.id }
    await client.organizations.setOrganizationUserDepartments({
      handler: { targetOrganizationId: fixture.organizationId },
      userId: fixture.member.id,
      departments: [{ departmentId: department.id, role: "MEMBER" }],
    })
    typeId = (await client.issueTypes.listIssueTypes({ handler })).data.find(type => !type.hasRequester)?.id ?? 0
    // in the organization, not in the department
    outsider = await addOrganizationMember(fixture.organizationId, "conversation-outsider")
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("postIssueMessage:200 replies and notes show on the issue, oldest first, and bump it", async() => {
    const issue = await createIssue("Printer jams")

    const reply = await client.issues.postIssueMessage({ handler, issueId: issue.id, body: "  We're on it.  ", internal: false })
    assert.strictEqual(reply.status, 200)
    assert.strictEqual(reply.data.body, "We're on it.")
    assert.strictEqual(reply.data.author?.id, fixture.admin.id)
    const note = await client.issues.postIssueMessage({ handler: { targetIssueId: issue.id }, issueId: issue.id, body: "Toner?", internal: true })
    assert.strictEqual(note.status, 200)

    const { data: detail } = await client.issues.getIssue({ handler, issueId: issue.id })
    assert.deepStrictEqual(detail.messages.map(message => [message.body, message.internal]), [["We're on it.", false], ["Toner?", true]])
    assert.ok(new Date(String(detail.updateTimestamp)).getTime() > new Date(String(issue.updateTimestamp)).getTime(), "a message bumps the issue")

    const blank = await client.issues.postIssueMessage({ handler, issueId: issue.id, body: "   ", internal: false })
    assert.strictEqual(blank.status, 400)
  })

  void it("postIssueMessage:403 outside the department, 404 for an issue of another department", async() => {
    const issue = await createIssue("Members only")
    const { data: other } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name: "Other conversation desk",
    })
    const elsewhere = await client.issues.postIssueMessage({ handler: { targetDepartmentId: other.id }, issueId: issue.id, body: "Hi", internal: false })
    assert.strictEqual(elsewhere.status, 404)

    await loginAs(outsider.email)
    try {
      assert.strictEqual((await client.issues.postIssueMessage({ handler, issueId: issue.id, body: "Hi", internal: false })).status, 403)
    } finally {
      await loginAs(fixture.admin.email)
    }
  })

  void it("mentions:400 for someone outside the department; listed for the mentioned member until read", async() => {
    const issue = await createIssue("Who restocks paper")

    const outside = await client.issues.postIssueMessage({
      handler,
      issueId: issue.id,
      body: "@Outsider can you check?",
      internal: true,
      mentionedUserIds: [outsider.id],
    })
    assert.strictEqual(outside.status, 400)

    // mentioning yourself notifies nobody
    const posted = await client.issues.postIssueMessage({
      handler,
      issueId: issue.id,
      body: "@Member can you restock the paper on floor 2?",
      internal: true,
      mentionedUserIds: [fixture.member.id, fixture.member.id, fixture.admin.id],
    })
    assert.strictEqual(posted.status, 200)
    assert.strictEqual((await client.issues.listMyMentions({})).data.pagination.totalItems, 0, "the author isn't mentioned")

    await loginAs(fixture.member.email)
    try {
      const { data: mine } = await client.issues.listMyMentions({})
      assert.strictEqual(mine.items.length, 1)
      assert.strictEqual(mine.unreadCount, 1)
      const [mention] = mine.items
      assert.ok(mention)
      assert.strictEqual(mention.message.id, posted.data.id)
      assert.strictEqual(mention.message.excerpt, "@Member can you restock the paper on floor 2?")
      assert.strictEqual(mention.issue.id, issue.id)
      assert.match(mention.issue.key, /-\d+$/)
      assert.strictEqual(mention.readTimestamp, null)

      assert.strictEqual((await client.issues.markMentionsRead({ mentionIds: [mention.id] })).data.updated, 1)
      assert.strictEqual((await client.issues.markMentionsRead({ mentionIds: [mention.id] })).data.updated, 0)
      const { data: afterRead } = await client.issues.listMyMentions({})
      assert.strictEqual(afterRead.unreadCount, 0)
      assert.notStrictEqual(afterRead.items[0]?.readTimestamp, null)
      assert.strictEqual((await client.issues.listMyMentions({ unread: true })).data.items.length, 0)
    } finally {
      await loginAs(fixture.admin.email)
    }
  })

  void it("markMentionsRead leaves someone else's mentions alone", async() => {
    const issue = await createIssue("Not yours to read")
    await client.issues.postIssueMessage({ handler, issueId: issue.id, body: "@Member ping", internal: true, mentionedUserIds: [fixture.member.id] })

    await loginAs(fixture.member.email)
    let mentionId: number
    try {
      mentionId = (await client.issues.listMyMentions({ unread: true })).data.items[0]?.id ?? 0
    } finally {
      await loginAs(fixture.admin.email)
    }
    assert.strictEqual((await client.issues.markMentionsRead({ mentionIds: [mentionId] })).data.updated, 0)
  })

  void it("attachments: uploaded, confirmed, carried by one message, downloaded under their name", async() => {
    const issue = await createIssue("Error log attached")
    const attachment = await upload(issue.id, "line 1\nline 2")

    const posted = await client.issues.postIssueMessage({ handler, issueId: issue.id, body: "Log attached", internal: true, attachmentIds: [attachment.id] })
    assert.strictEqual(posted.status, 200)
    assert.deepStrictEqual(posted.data.attachments.map(file => file.fileName), ["notes.txt"])

    const { data: detail } = await client.issues.getIssue({ handler, issueId: issue.id })
    assert.strictEqual(detail.messages[0]?.attachments[0]?.id, attachment.id)

    const download = await client.issues.getIssueAttachmentDownloadUrl({ handler, attachmentId: attachment.id })
    assert.strictEqual(download.status, 200)
    assert.strictEqual(await (await fetch(download.data.url)).text(), "line 1\nline 2")

    // already carried by a message
    const again = await client.issues.postIssueMessage({ handler, issueId: issue.id, body: "Again", internal: true, attachmentIds: [attachment.id] })
    assert.strictEqual(again.status, 400)
  })

  void it("attachments:400 unconfirmed or someone else's, 409 confirming before the upload", async() => {
    const issue = await createIssue("Attachment rules")

    const unconfirmed = await upload(issue.id, "draft", false)
    const early = await client.issues.postIssueMessage({ handler, issueId: issue.id, body: "Too early", internal: true, attachmentIds: [unconfirmed.id] })
    assert.strictEqual(early.status, 400)

    const neverUploaded = await client.issues.createIssueAttachment({ handler, issueId: issue.id, fileName: "ghost.txt", mimeType: "text/plain", size: 5 })
    const confirm = await client.issues.confirmIssueAttachmentUpload({ handler, attachmentId: neverUploaded.data.attachment.id })
    assert.strictEqual(confirm.status, 409)

    await loginAs(fixture.member.email)
    let membersFile: number
    try {
      membersFile = (await upload(issue.id, "member's file")).id
    } finally {
      await loginAs(fixture.admin.email)
    }
    const notMine = await client.issues.postIssueMessage({ handler, issueId: issue.id, body: "Not mine", internal: true, attachmentIds: [membersFile] })
    assert.strictEqual(notMine.status, 400)
    // waiting for a message, it's only the uploader's to download
    assert.strictEqual((await client.issues.getIssueAttachmentDownloadUrl({ handler, attachmentId: membersFile })).status, 404)
  })
})
