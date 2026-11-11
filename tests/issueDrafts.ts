import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

// None of these calls the language model: the files are "PDFs" it can't read, so the analysis is refused before
// the model, and the source the issue gets fails its review as unsupported, without reaching the model either.

void describe("issue drafts", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let department: { targetDepartmentId: number }
  let otherDepartment: { targetDepartmentId: number }
  let typeId: number
  let otherTypeId: number
  let outsider: { email: string }

  /** Uploads an unreadable "PDF" to the draft and confirms it. */
  const uploadFile = async(draftId: number, fileName = "call.pdf") => {
    const body = Buffer.from("not really a pdf")
    const created = await client.creationDrafts.createCreationDraftFile({ draftId, fileName, mimeType: "application/pdf", size: body.length })
    assert.strictEqual(created.status, 200, `setup: creating ${fileName}`)
    await fetch(created.data.uploadUrl, { method: "PUT", headers: { "Content-Type": "application/pdf" }, body })
    const confirmed = await client.creationDrafts.confirmCreationDraftFileUpload({ draftId, fileId: created.data.file.id })
    assert.strictEqual(confirmed.status, 200, `setup: confirming ${fileName}`)
    return confirmed.data
  }

  const createDraft = async(handler = department) => {
    const created = await client.creationDrafts.createIssueDraft({ handler })
    assert.strictEqual(created.status, 200)
    return created.data
  }

  const createIssue = (draftId: number | null, handler = department) =>
    client.issues.createIssue({ handler, title: "From a call", typeId, priority: "MEDIUM", draftId })

  before(async() => {
    fixture = await createOrganizationFixture()
    await loginAs(fixture.admin.email)
    const organization = { targetOrganizationId: fixture.organizationId }
    const { data: created } = await client.departments.createDepartment({ handler: organization, name: "Drafts desk", template: "SUPPORT" })
    const { data: other } = await client.departments.createDepartment({ handler: organization, name: "Other desk", template: "SUPPORT" })
    department = { targetDepartmentId: created.id }
    otherDepartment = { targetDepartmentId: other.id }
    await client.organizations.setOrganizationUserDepartments({
      handler: organization,
      userId: fixture.member.id,
      departments: [{ departmentId: created.id, role: "MEMBER" }],
    })
    typeId = (await client.issueTypes.listIssueTypes({ handler: department })).data.find(type => !type.hasRequester)?.id ?? 0
    otherTypeId = (await client.issueTypes.listIssueTypes({ handler: otherDepartment })).data.find(type => !type.hasRequester)?.id ?? 0
    // in the organization, in no department
    outsider = await addOrganizationMember(fixture.organizationId, "draft-outsider")
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("is created by whoever can create issues in the department: members, and org admins outside it", async() => {
    await loginAs(fixture.member.email)
    const draft = await createDraft()
    assert.strictEqual(draft.kind, "ISSUE")
    assert.strictEqual(draft.departmentId, department.targetDepartmentId)
    assert.strictEqual(draft.issueProposal, null)
    assert.deepStrictEqual(draft.missing, ["title"])

    // the admin belongs to no department
    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.creationDrafts.createIssueDraft({ handler: otherDepartment })).status, 200)

    await loginAs(outsider.email)
    assert.strictEqual((await client.creationDrafts.createIssueDraft({ handler: department })).status, 403)
    assert.strictEqual((await client.creationDrafts.getCreationDraft({ draftId: draft.id })).status, 404)
  })

  void it("takes one file, has no conversation, and its proposal isn't edited", async() => {
    await loginAs(fixture.member.email)
    const draft = await createDraft()
    await uploadFile(draft.id)

    const second = await client.creationDrafts.createCreationDraftFile({ draftId: draft.id, fileName: "more.pdf", mimeType: "application/pdf", size: 10 })
    assert.strictEqual(second.status, 400)
    const message = await client.creationDrafts.sendCreationDraftMessageStream({ draftId: draft.id, text: "Fill it in", fileIds: [] })
    assert.strictEqual(message.status, 400)
    const edit = await client.creationDrafts.updateCreationDraftProposal({ draftId: draft.id })
    assert.strictEqual(edit.status, 400)
  })

  void it("is analyzed once its file is uploaded, for a type of its department, and a file it can't read is refused", async() => {
    await loginAs(fixture.member.email)
    const draft = await createDraft()
    assert.strictEqual((await client.creationDrafts.analyzeIssueDraft({ draftId: draft.id, typeId })).status, 409)

    await uploadFile(draft.id)
    assert.strictEqual((await client.creationDrafts.analyzeIssueDraft({ draftId: draft.id, typeId: otherTypeId })).status, 400)

    const unreadable = await client.creationDrafts.analyzeIssueDraft({ draftId: draft.id, typeId })
    assert.strictEqual(unreadable.status, 400)

    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.creationDrafts.analyzeIssueDraft({ draftId: draft.id, typeId })).status, 404)
  })

  void it("makes one issue, whose first source is the draft's file, already processed and not reviewed", async() => {
    await loginAs(fixture.member.email)
    const draft = await createDraft()
    assert.strictEqual((await createIssue(draft.id)).status, 400, "a draft without its file")
    await uploadFile(draft.id, "customer-call.pdf")

    const created = await createIssue(draft.id)
    assert.strictEqual(created.status, 200)
    const sources = await client.issues.listIssueSources({ handler: { targetIssueId: created.data.id }, issueId: created.data.id })
    assert.strictEqual(sources.status, 200)
    assert.strictEqual(sources.data.length, 1)
    const source = sources.data[0]
    assert.strictEqual(source?.fileName, "customer-call.pdf")
    assert.strictEqual(source.status, "PROCESSED", "the model already read it to fill in the form")
    assert.strictEqual(source.review, null)

    // the file is there to open, for the department, not only for who uploaded it
    const download = { handler: { targetIssueId: created.data.id }, attachmentId: source.attachmentId }
    assert.strictEqual((await client.issues.getIssueAttachmentDownloadUrl(download)).status, 200)
    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.issues.getIssueAttachmentDownloadUrl(download)).status, 200)
    const guest = await addOrganizationMember(fixture.organizationId, "draft-source-guest")
    assert.strictEqual((await client.issues.shareIssue({ handler: department, issueId: created.data.id, userId: guest.id })).status, 200)
    await loginAs(guest.email)
    assert.strictEqual((await client.issues.getIssueAttachmentDownloadUrl(download)).status, 404, "a shared issue's sources stay the department's")
    await loginAs(fixture.member.email)

    const confirmed = await client.creationDrafts.getCreationDraft({ draftId: draft.id })
    assert.strictEqual(confirmed.data.status, "CONFIRMED")
    assert.strictEqual((await createIssue(draft.id)).status, 409)
  })

  void it("starts the issue's checklist with the items given", async() => {
    await loginAs(fixture.member.email)
    const created = await client.issues.createIssue({
      handler: department,
      title: "Follow-ups from a call",
      typeId,
      priority: "MEDIUM",
      checklist: [{ text: "Call the customer back", due: "2030-01-15", reminder: true }, { text: "Send the corrected invoice", assigneeId: fixture.member.id }],
    })
    assert.strictEqual(created.status, 200)
    const items = await service("issueChecklistItems").list({ where: { issueId: created.data.id }, orderBy: { id: "asc" } })
    assert.deepStrictEqual(items.map(({ text, assigneeId, due, reminder }) => ({ text, assigneeId, due, reminder })), [
      { text: "Call the customer back", assigneeId: null, due: "2030-01-15", reminder: true },
      { text: "Send the corrected invoice", assigneeId: fixture.member.id, due: null, reminder: false },
    ])

    const outsider = await addOrganizationMember(fixture.organizationId, "checklist-outsider")
    const refused = await client.issues.createIssue({ handler: department, title: "Owned elsewhere", typeId, priority: "MEDIUM", checklist: [{ text: "Not theirs", assigneeId: outsider.id }] })
    assert.strictEqual(refused.status, 400)
  })

  void it("is only its creator's, in its own department", async() => {
    await loginAs(fixture.member.email)
    const draft = await createDraft()
    await uploadFile(draft.id)

    await loginAs(fixture.admin.email)
    assert.strictEqual((await createIssue(draft.id)).status, 404, "someone else's draft")

    const adminDraft = await createDraft()
    await uploadFile(adminDraft.id)
    const elsewhere = await client.issues.createIssue({ handler: otherDepartment, title: "Elsewhere", typeId: otherTypeId, priority: "MEDIUM", draftId: adminDraft.id })
    assert.strictEqual(elsewhere.status, 404, "a draft of another department")
  })
})
