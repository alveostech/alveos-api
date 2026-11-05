import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { ISSUE_PRIORITY } from "$types/issues"
import { ISSUE_SOURCE_STATUS, type SourceReview } from "$types/issueSources"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { createOrganizationFixture, loginAs } from "./_fixtures"

const POLL_MS = 500
const POLL_LIMIT_MS = 30_000

void describe("issue sources", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let departmentHandler: { targetDepartmentId: number }
  let typeId: number
  let outsiderId: number

  const createIssue = async(title: string) => {
    const { status, data } = await client.issues.createIssue({ handler: departmentHandler, title, typeId, priority: "MEDIUM" })
    assert.strictEqual(status, 200)
    return data
  }

  /** Uploads `content` as an attachment of the issue, as the person signed in. */
  const upload = async(issueId: number, content: string, fileName = "notes.txt", mimeType: "text/plain" | "application/pdf" = "text/plain") => {
    const handler = { targetIssueId: issueId }
    const { data } = await client.issues.createIssueAttachment({ handler, issueId, fileName, mimeType, size: Buffer.byteLength(content) })
    await fetch(data.uploadUrl, { method: "PUT", headers: { "Content-Type": mimeType }, body: content })
    assert.strictEqual((await client.issues.confirmIssueAttachmentUpload({ handler, attachmentId: data.attachment.id })).status, 200)
    return data.attachment
  }

  /** A source already reviewed, as the background job leaves it; the model isn't called by these tests. */
  const reviewedSource = async(issueId: number, review: SourceReview) => {
    const attachment = await upload(issueId, "Call notes")
    return service("issueSources").insert({
      issueId,
      attachmentId: attachment.id,
      uploaderId: fixture.member.id,
      status: ISSUE_SOURCE_STATUS.TO_REVIEW,
      review,
    })
  }

  const sourcesOf = async(issueId: number) => (await client.issues.listIssueSources({ handler: { targetIssueId: issueId }, issueId })).data

  before(async() => {
    fixture = await createOrganizationFixture()
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name: "Sources desk",
      template: "SUPPORT",
    })
    departmentHandler = { targetDepartmentId: department.id }
    await client.organizations.setOrganizationUserDepartments({
      handler: { targetOrganizationId: fixture.organizationId },
      userId: fixture.member.id,
      departments: [{ departmentId: department.id, role: "MEMBER" }],
    })
    typeId = (await client.issueTypes.listIssueTypes({ handler: departmentHandler })).data.find(type => !type.hasRequester)?.id ?? 0
    outsiderId = fixture.admin.id
    await loginAs(fixture.member.email)
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("is reviewed in the background: a file it can't read fails as unsupported", async() => {
    const issue = await createIssue("Unreadable evidence")
    const attachment = await upload(issue.id, "not really a pdf", "scan.pdf", "application/pdf")
    const handler = { targetIssueId: issue.id }

    const created = await client.issues.createIssueSource({ handler, issueId: issue.id, attachmentId: attachment.id })
    assert.strictEqual(created.status, 200)
    assert.strictEqual(created.data.status, "PROCESSING")
    assert.strictEqual(created.data.fileName, "scan.pdf")

    const again = await client.issues.createIssueSource({ handler, issueId: issue.id, attachmentId: attachment.id })
    assert.strictEqual(again.status, 409)

    let source = created.data
    for (let waited = 0; source.status === "PROCESSING" && waited < POLL_LIMIT_MS; waited += POLL_MS) {
      await new Promise(resolve => setTimeout(resolve, POLL_MS))
      source = (await sourcesOf(issue.id)).find(item => item.id === created.data.id) ?? source
    }
    assert.strictEqual(source.status, "FAILED")
    assert.strictEqual(source.failure, "UNSUPPORTED")

    const retried = await client.issues.retryIssueSource({ handler, issueId: issue.id, sourceId: source.id })
    assert.strictEqual(retried.data.status, "PROCESSING")
  })

  void it("only takes the uploader's own attachments", async() => {
    const issue = await createIssue("Someone else's file")
    await loginAs(fixture.admin.email)
    const attachment = await upload(issue.id, "Admin's notes")
    await loginAs(fixture.member.email)

    const created = await client.issues.createIssueSource({ handler: { targetIssueId: issue.id }, issueId: issue.id, attachmentId: attachment.id })
    assert.strictEqual(created.status, 404)
  })

  void it("applies the accepted changes, as edited, logged as coming from the source", async() => {
    const issue = await createIssue("Printer jams")
    const handler = { targetIssueId: issue.id }
    const source = await reviewedSource(issue.id, {
      summary: "The customer says it jams on duplex.",
      highlights: ["it jams on duplex"],
      changes: [
        { id: 1, kind: "note", body: "Jams on duplex only." },
        { id: 2, kind: "priority", priority: ISSUE_PRIORITY.LOW },
        { id: 3, kind: "checklistItem", text: "Replace the roller", assigneeId: null, due: null, reminder: false },
      ],
    })

    const draft = await client.issues.saveIssueSourceDraft({
      handler,
      issueId: issue.id,
      sourceId: source.id,
      decisions: [{ change: { id: 3, kind: "checklistItem" }, accepted: false }],
    })
    assert.strictEqual(draft.data.draft?.length, 1)

    const applied = await client.issues.applyIssueSource({
      handler,
      issueId: issue.id,
      sourceId: source.id,
      changes: [
        { id: 1, kind: "note", body: "Jams on duplex only, since Monday." },
        { id: 2, kind: "priority", priority: "HIGH" },
      ],
    })
    assert.strictEqual(applied.status, 200)
    assert.strictEqual(applied.data.status, "PROCESSED")
    assert.strictEqual(applied.data.appliedChanges?.length, 2)
    assert.strictEqual(applied.data.draft, null)
    assert.strictEqual(applied.data.processedBy?.id, fixture.member.id)

    const { data: detail } = await client.issues.getIssue({ handler, issueId: issue.id })
    assert.strictEqual(detail.priority, "HIGH")
    const note = detail.messages.find(message => message.body === "Jams on duplex only, since Monday.")
    assert.strictEqual(note?.sourceId, source.id)
    assert.strictEqual(note.internal, true)
    assert.ok(detail.events.some(event => event.kind === "PRIORITY_CHANGED" && event.sourceId === source.id))
    assert.strictEqual(detail.checklistItems.length, 0)

    const twice = await client.issues.applyIssueSource({ handler, issueId: issue.id, sourceId: source.id, changes: [] })
    assert.strictEqual(twice.status, 409)
  })

  void it("applies nothing when the issue refuses one change", async() => {
    const issue = await createIssue("Refund request")
    const handler = { targetIssueId: issue.id }
    const source = await reviewedSource(issue.id, { summary: "", highlights: [], changes: [] })

    const applied = await client.issues.applyIssueSource({
      handler,
      issueId: issue.id,
      sourceId: source.id,
      changes: [
        { id: 1, kind: "note", body: "Refund approved." },
        // not in the department
        { id: 2, kind: "assignee", assigneeId: outsiderId + 1_000_000 },
      ],
    })
    assert.strictEqual(applied.status, 400)

    const [after] = await sourcesOf(issue.id)
    assert.strictEqual(after?.status, "TO_REVIEW")
    const { data: detail } = await client.issues.getIssue({ handler, issueId: issue.id })
    assert.ok(!detail.messages.some(message => message.body === "Refund approved."))
  })

  void it("waits in My work of the person who uploaded it", async() => {
    const issue = await createIssue("Damaged parcel")
    const source = await reviewedSource(issue.id, {
      summary: "A photo of the parcel.",
      highlights: [],
      changes: [{ id: 1, kind: "note", body: "The box is crushed." }],
    })

    const mine = await client.issues.listMySourcesToReview({})
    const listed = mine.data.find(item => item.id === source.id)
    assert.strictEqual(listed?.proposedChanges, 1)
    assert.strictEqual(listed.issue.id, issue.id)

    await loginAs(fixture.admin.email)
    assert.ok(!(await client.issues.listMySourcesToReview({})).data.some(item => item.id === source.id))
    await loginAs(fixture.member.email)
  })
})
