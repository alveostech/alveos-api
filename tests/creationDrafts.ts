import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
// first, as the server loads them: the knowledge documents and the transcriptions job import each other
import "$jobs/transcriptions"
import { readOrganizationProposal, readProjectProposal } from "$domains/creationDrafts/proposals"
import { draftFilesToKnowledge } from "$domains/creationDrafts/toKnowledge"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { createAccount, createOrganizationFixture, loginAs, uniqueEmail } from "./_fixtures"
import { latestEmailTo } from "./_mailhog"

// None of these calls the language model: messages are only tried where they're refused before the stream,
// and drafts are confirmed without files, so no summary is written (files go to the knowledge base on their own test).

const EMPTY_ORGANIZATION = { name: null, description: "", departments: [], people: [], projects: [] }

void describe("creation drafts", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let department: { targetDepartmentId: number }
  const createdOrganizations: number[] = []

  /** A new account, signed in: someone who just signed up. */
  const signUpSomeone = async(label: string) => {
    const account = await createAccount(label)
    await loginAs(account.email)
    return account
  }

  /** Uploads a small text file to the draft and confirms it. */
  const uploadFile = async(draftId: number, fileName = "notes.txt") => {
    const body = Buffer.from("Acme has a Sales department and a Support department.")
    const created = await client.creationDrafts.createCreationDraftFile({ draftId, fileName, mimeType: "text/plain", size: body.length })
    assert.strictEqual(created.status, 200, `setup: creating ${fileName}`)
    await fetch(created.data.uploadUrl, { method: "PUT", headers: { "Content-Type": "text/plain" }, body })
    return created.data.file
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    await loginAs(fixture.admin.email)
    const { data } = await client.departments.createDepartment({ handler: { targetOrganizationId: fixture.organizationId }, name: "Engineering", template: "BLANK" })
    department = { targetDepartmentId: data.id }
  })

  after(async() => {
    for (const id of createdOrganizations) {
      await service("organizations").delete(id)
    }
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("an organization draft is picked up again, and is only its creator's", async() => {
    await signUpSomeone("draft-owner")
    const first = await client.creationDrafts.createOrganizationDraft({})
    assert.strictEqual(first.status, 200)
    assert.strictEqual(first.data.kind, "ORGANIZATION")
    assert.deepStrictEqual(first.data.missing, ["name"])
    const again = await client.creationDrafts.createOrganizationDraft({})
    assert.strictEqual(again.data.id, first.data.id)

    await signUpSomeone("draft-stranger")
    assert.strictEqual((await client.creationDrafts.getCreationDraft({ draftId: first.data.id })).status, 404)
    assert.strictEqual((await client.creationDrafts.discardCreationDraft({ draftId: first.data.id })).status, 404)
  })

  void it("files: uploaded then ready, removable, at most 10, and a message waits for its upload", async() => {
    await signUpSomeone("draft-files")
    const { data: draft } = await client.creationDrafts.createOrganizationDraft({})

    const pending = await client.creationDrafts.createCreationDraftFile({ draftId: draft.id, fileName: "later.txt", mimeType: "text/plain", size: 10 })
    const early = await client.creationDrafts.sendCreationDraftMessageStream({ draftId: draft.id, text: "", fileIds: [pending.data.file.id] })
    assert.strictEqual(early.status, 400)
    assert.strictEqual((await client.creationDrafts.confirmCreationDraftFileUpload({ draftId: draft.id, fileId: pending.data.file.id })).status, 409)

    const file = await uploadFile(draft.id)
    const confirmed = await client.creationDrafts.confirmCreationDraftFileUpload({ draftId: draft.id, fileId: file.id })
    assert.strictEqual(confirmed.data.status, "READY")

    assert.strictEqual((await client.creationDrafts.deleteCreationDraftFile({ draftId: draft.id, fileId: pending.data.file.id })).status, 200)
    for (let i = 0; i < 9; i++) {
      await client.creationDrafts.createCreationDraftFile({ draftId: draft.id, fileName: `f${i}.txt`, mimeType: "text/plain", size: 10 })
    }
    const tooMany = await client.creationDrafts.createCreationDraftFile({ draftId: draft.id, fileName: "11.txt", mimeType: "text/plain", size: 10 })
    assert.strictEqual(tooMany.status, 400)

    assert.strictEqual((await client.creationDrafts.getCreationDraft({ draftId: draft.id })).data.files.length, 10)
    assert.strictEqual((await client.creationDrafts.discardCreationDraft({ draftId: draft.id })).status, 200)
    assert.strictEqual((await client.creationDrafts.getCreationDraft({ draftId: draft.id })).status, 404)
  })

  void it("messages: refused without text or files, or on someone else's draft", async() => {
    const owner = await signUpSomeone("draft-messages")
    const { data: draft } = await client.creationDrafts.createOrganizationDraft({})
    assert.strictEqual((await client.creationDrafts.sendCreationDraftMessageStream({ draftId: draft.id, text: "  ", fileIds: [] })).status, 400)

    await signUpSomeone("draft-messages-other")
    assert.strictEqual((await client.creationDrafts.sendCreationDraftMessageStream({ draftId: draft.id, text: "Hi", fileIds: [] })).status, 404)
    await loginAs(owner.email)
  })

  void it("the model's proposal: a field left out keeps its value, a wrong one is dropped", () => {
    const current = { ...EMPTY_ORGANIZATION, name: "Acme", departments: [{ name: "Sales", description: "" }] }
    // what broke it: only some of the fields
    assert.deepStrictEqual(readOrganizationProposal({ name: "Acme Rockets" }, current), { ...current, name: "Acme Rockets" })
    assert.deepStrictEqual(readOrganizationProposal({ people: [{ name: "Ivy", email: 3, role: "BOSS" }, "nobody"] }, null), {
      ...EMPTY_ORGANIZATION,
      people: [{ name: "Ivy", email: null, role: "MEMBER", departments: [] }],
    })
    assert.strictEqual(readOrganizationProposal("not an object", current), null)
    assert.deepStrictEqual(readProjectProposal({ leadDepartmentId: "7", members: [{ userId: 4 }, { userId: "x" }] }, null), {
      name: null, description: "", leadDepartmentId: null, startDate: null, endDate: null, members: [{ userId: 4, role: "MEMBER" }],
    })
  })

  void it("an edited proposal is made consistent", async() => {
    await signUpSomeone("draft-proposal")
    const { data: draft } = await client.creationDrafts.createOrganizationDraft({})
    const { status, data } = await client.creationDrafts.updateCreationDraftProposal({
      draftId: draft.id,
      organizationProposal: {
        name: "  Acme  ",
        description: "",
        departments: [{ name: "Sales", description: "" }, { name: " sales ", description: "again" }],
        people: [
          { name: "Ann", email: "ANN@ACME.TEST", role: "ADMIN", departments: ["SALES", "Nowhere"] },
          { name: "Ann again", email: "ann@acme.test", role: "MEMBER", departments: [] },
          { name: "Bob", email: "not an email", role: "MEMBER", departments: [] },
        ],
        projects: [{ name: "Launch", description: "", completed: false, leadDepartment: "Marketing", startDate: "2026-12-01", endDate: "2026-11-01", members: ["ann@acme.test", "who@acme.test"] }],
      },
    })
    assert.strictEqual(status, 200)
    const proposal = data.organizationProposal
    assert.ok(proposal)
    assert.strictEqual(proposal.name, "Acme")
    assert.deepStrictEqual(proposal.departments.map(({ name }) => name), ["Sales"])
    assert.deepStrictEqual(proposal.people.map(({ email, departments }) => ({ email, departments })), [
      { email: "ann@acme.test", departments: ["Sales"] },
      { email: null, departments: [] },
    ])
    assert.deepStrictEqual(proposal.projects[0], { name: "Launch", description: "", completed: false, leadDepartment: null, startDate: "2026-12-01", endDate: null, members: ["ann@acme.test"] })
    assert.deepStrictEqual(data.missing, [])

    // the proposal of the other kind is refused
    const wrong = await client.creationDrafts.updateCreationDraftProposal({
      draftId: draft.id,
      projectProposal: { name: "x", description: "", leadDepartmentId: null, startDate: null, endDate: null, members: [] },
    })
    assert.strictEqual(wrong.status, 400)
  })

  void it("confirm: the organization, its creator an admin, departments, only the ticked invites, projects; once", async() => {
    const creator = await signUpSomeone("draft-confirm")
    const { data: draft } = await client.creationDrafts.createOrganizationDraft({})
    const invited = uniqueEmail("draft-invited")
    const notTicked = uniqueEmail("draft-not-ticked")

    assert.strictEqual((await client.creationDrafts.confirmOrganizationDraft({ draftId: draft.id, proposal: EMPTY_ORGANIZATION, invite: [] })).status, 400)

    const confirmed = await client.creationDrafts.confirmOrganizationDraft({
      draftId: draft.id,
      invite: [invited],
      proposal: {
        name: "Acme",
        description: "Rockets",
        departments: [{ name: "Sales", description: "" }, { name: "Support", description: "" }],
        people: [
          { name: "Ivy", email: invited, role: "ADMIN", departments: ["Sales"] },
          { name: "Nat", email: notTicked, role: "MEMBER", departments: ["Support"] },
        ],
        projects: [
          { name: "Launch", description: "First rocket", completed: false, leadDepartment: "Sales", startDate: null, endDate: null, members: [invited, notTicked] },
          { name: "Prototype", description: "Done last year", completed: true, leadDepartment: "Support", startDate: "2025-01-01", endDate: "2025-12-31", members: [] },
          { name: "Leaderless", description: "", completed: false, leadDepartment: null, startDate: null, endDate: null, members: [] },
        ],
      },
    })
    assert.strictEqual(confirmed.status, 200)
    const { organizationId } = confirmed.data
    createdOrganizations.push(organizationId)
    assert.deepStrictEqual(confirmed.data.invites, [{ email: invited, status: "INVITED" }])
    assert.strictEqual(confirmed.data.projects, 2)
    assert.strictEqual(confirmed.data.summaryArticleId, null)

    const me = await client.auth.me({})
    assert.deepStrictEqual(me.data.organizationUsers.map(({ organizationId: id, role }) => ({ id, role })), [{ id: organizationId, role: "ADMIN" }])
    assert.match((await latestEmailTo(invited))?.subject ?? "", /invited you to join Acme/)
    assert.strictEqual(await latestEmailTo(notTicked), null)

    const handler = { targetOrganizationId: organizationId }
    const departments = await client.departments.listOrganizationDepartments({ handler })
    assert.deepStrictEqual(departments.data.items.map(({ name }) => name).sort(), ["Sales", "Support"])
    const projects = await client.projects.listOrganizationProjects({ handler })
    // a finished one is kept as history: COMPLETED, not archived (archived projects are deleted after a while)
    assert.deepStrictEqual(projects.data.items.map(({ name, status }) => [name, status]).sort(), [["Launch", "ACTIVE"], ["Prototype", "COMPLETED"]])

    const twice = await client.creationDrafts.confirmOrganizationDraft({ draftId: draft.id, proposal: { ...EMPTY_ORGANIZATION, name: "Acme" }, invite: [] })
    assert.strictEqual(twice.status, 409)
    // a new draft for a second organization
    const next = await client.creationDrafts.createOrganizationDraft({})
    assert.notStrictEqual(next.data.id, draft.id)
    await loginAs(creator.email)
  })

  void it("a project draft: department admins only, the organization's people only", async() => {
    await loginAs(fixture.member.email)
    assert.strictEqual((await client.creationDrafts.createProjectDraft({ handler: department })).status, 403)

    await loginAs(fixture.admin.email)
    const { status, data: draft } = await client.creationDrafts.createProjectDraft({ handler: department })
    assert.strictEqual(status, 200)
    // led by the department it starts from: only the name is missing
    assert.strictEqual(draft.projectProposal?.leadDepartmentId, department.targetDepartmentId)
    assert.deepStrictEqual(draft.missing, ["name"])
    const outsider = await createAccount("draft-outsider")

    const updated = await client.creationDrafts.updateCreationDraftProposal({
      draftId: draft.id,
      projectProposal: {
        name: "Migration",
        description: "Move to the cloud",
        leadDepartmentId: department.targetDepartmentId,
        startDate: null,
        endDate: null,
        members: [{ userId: fixture.member.id, role: "MEMBER" }, { userId: outsider.id, role: "MEMBER" }],
      },
    })
    assert.deepStrictEqual(updated.data.projectProposal?.members, [{ userId: fixture.member.id, role: "MEMBER" }])

    const proposal = updated.data.projectProposal
    assert.ok(proposal)
    const confirmed = await client.creationDrafts.confirmProjectDraft({ draftId: draft.id, proposal })
    assert.strictEqual(confirmed.status, 200)
    assert.strictEqual(confirmed.data.project.name, "Migration")
    assert.strictEqual(confirmed.data.documents, 0)
    assert.strictEqual((await client.creationDrafts.confirmProjectDraft({ draftId: draft.id, proposal })).status, 409)
  })

  void it("the draft's files become documents at the root of the space", async() => {
    await loginAs(fixture.admin.email)
    const { data: draft } = await client.creationDrafts.createProjectDraft({ handler: department })
    const file = await uploadFile(draft.id, "brief.txt")
    await client.creationDrafts.confirmCreationDraftFileUpload({ draftId: draft.id, fileId: file.id })

    const space = { organizationId: fixture.organizationId, departmentId: null, projectId: null }
    assert.strictEqual(await draftFilesToKnowledge({ draftId: draft.id, space, authorId: fixture.admin.id }), 1)

    const { data } = await client.knowledge.listKnowledgeItems({ handler: { targetOrganizationId: fixture.organizationId }, folderId: null })
    const document = data.items.find(({ title }) => title === "brief.txt")
    assert.ok(document, "the file is a document of the organization's root")
    assert.strictEqual(document.type, "DOCUMENT")
    await client.creationDrafts.discardCreationDraft({ draftId: draft.id })
  })
})
