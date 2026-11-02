import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import service from "$utils/service"
import { postgresInstance } from "$utils/drizzle/instance"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

type SpaceHandler = { targetOrganizationId: number } | { targetDepartmentId: number }

/** Creates a document, PUTs its content to the presigned URL and confirms the upload. */
const uploadDocument = async(handler: SpaceHandler, folderId: number | null, title: string, content: string) => {
  const created = await client.knowledge.createKnowledgeDocument({
    handler,
    folderId,
    title,
    mimeType: "text/plain",
    size: Buffer.byteLength(content),
  })
  assert.strictEqual(created.status, 200, `setup: creating document ${title}`)

  const upload = await fetch(created.data.uploadUrl, { method: "PUT", headers: { "Content-Type": "text/plain" }, body: content })
  assert.strictEqual(upload.status, 200, `setup: uploading document ${title}`)

  const confirmed = await client.knowledge.confirmKnowledgeDocumentUpload({ handler, itemId: created.data.item.id })
  assert.strictEqual(confirmed.status, 200, `setup: confirming document ${title}`)
  return confirmed.data
}

void describe("knowledge", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetOrganizationId: number }

  before(async() => {
    fixture = await createOrganizationFixture()
    handler = { targetOrganizationId: fixture.organizationId }
    await loginAs(fixture.admin.email)
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("handler:400 when it targets both the organization and a department", async() => {
    const { status } = await client.knowledge.listKnowledgeFolders({
      handler: { targetOrganizationId: fixture.organizationId, targetDepartmentId: 1 },
    })
    assert.strictEqual(status, 400)
  })

  void it("createKnowledgeFolder:200 nested, 409 on a sibling name in any case, 404 on a missing parent", async() => {
    const root = await client.knowledge.createKnowledgeFolder({ handler, name: "  Policies  " })
    assert.strictEqual(root.status, 200)
    assert.strictEqual(root.data.name, "Policies")
    assert.strictEqual(root.data.departmentId, null)

    const child = await client.knowledge.createKnowledgeFolder({ handler, parentId: root.data.id, name: "HR" })
    assert.strictEqual(child.status, 200)
    assert.strictEqual(child.data.parentId, root.data.id)

    const duplicate = await client.knowledge.createKnowledgeFolder({ handler, name: "policies" })
    assert.strictEqual(duplicate.status, 409)

    const missingParent = await client.knowledge.createKnowledgeFolder({ handler, parentId: -1, name: "Orphan" })
    assert.strictEqual(missingParent.status, 404)

    const { status, data } = await client.knowledge.listKnowledgeFolders({ handler })
    assert.strictEqual(status, 200)
    assert.ok(data.some(({ id }) => id === child.data.id))
  })

  void it("renameKnowledgeFolder:200, 409 on a sibling's name", async() => {
    const { data: first } = await client.knowledge.createKnowledgeFolder({ handler, name: "Drafts" })
    await client.knowledge.createKnowledgeFolder({ handler, name: "Archive" })

    const renamed = await client.knowledge.renameKnowledgeFolder({ handler, folderId: first.id, name: "Working drafts" })
    assert.strictEqual(renamed.status, 200)
    assert.strictEqual(renamed.data.name, "Working drafts")

    const clash = await client.knowledge.renameKnowledgeFolder({ handler, folderId: first.id, name: "ARCHIVE" })
    assert.strictEqual(clash.status, 409)
  })

  void it("createKnowledgeDocument:400 on an unsupported type or an oversized file", async() => {
    const wrongType = await client.knowledge.createKnowledgeDocument({
      handler,
      title: "photo.png",
      mimeType: "image/png" as "text/plain",
      size: 10,
    })
    assert.strictEqual(wrongType.status, 400)

    const tooBig = await client.knowledge.createKnowledgeDocument({
      handler,
      title: "huge.pdf",
      mimeType: "application/pdf",
      size: 25 * 1024 * 1024 + 1,
    })
    assert.strictEqual(tooBig.status, 400)
  })

  void it("document upload: hidden and 409 until uploaded, then listed, downloadable and deletable", async() => {
    const content = "Everyone can work remotely up to 3 days a week."
    const created = await client.knowledge.createKnowledgeDocument({
      handler,
      title: "remote-work.txt",
      mimeType: "text/plain",
      size: Buffer.byteLength(content),
    })
    assert.strictEqual(created.status, 200)
    assert.strictEqual(created.data.item.documentStatus, "PENDING")
    assert.strictEqual(created.data.item.author?.id, fixture.admin.id)
    const itemId = created.data.item.id

    const listedIds = async() => {
      const { data } = await client.knowledge.listKnowledgeItems({ handler, nItems: 100 })
      return data.items.map(({ id }) => id)
    }
    assert.ok(!(await listedIds()).includes(itemId))

    const early = await client.knowledge.confirmKnowledgeDocumentUpload({ handler, itemId })
    assert.strictEqual(early.status, 409)

    const upload = await fetch(created.data.uploadUrl, { method: "PUT", headers: { "Content-Type": "text/plain" }, body: content })
    assert.strictEqual(upload.status, 200)

    const confirmed = await client.knowledge.confirmKnowledgeDocumentUpload({ handler, itemId })
    assert.strictEqual(confirmed.status, 200)
    assert.strictEqual(confirmed.data.documentStatus, "READY")
    assert.ok((await listedIds()).includes(itemId))

    const download = await client.knowledge.getKnowledgeDocumentDownloadUrl({ handler, itemId })
    assert.strictEqual(download.status, 200)
    const file = await fetch(download.data.url)
    assert.strictEqual(await file.text(), content)

    const deleted = await client.knowledge.deleteKnowledgeItem({ handler, itemId })
    assert.strictEqual(deleted.status, 200)

    const again = await client.knowledge.deleteKnowledgeItem({ handler, itemId })
    assert.strictEqual(again.status, 404)
  })

  void it("deleteKnowledgeFolder:200 removes its subfolders and documents", async() => {
    const { data: parent } = await client.knowledge.createKnowledgeFolder({ handler, name: "Old runbooks" })
    const { data: child } = await client.knowledge.createKnowledgeFolder({ handler, parentId: parent.id, name: "Incidents" })
    const document = await uploadDocument(handler, child.id, "checklist.txt", "Open an incident channel.")

    const deleted = await client.knowledge.deleteKnowledgeFolder({ handler, folderId: parent.id })
    assert.strictEqual(deleted.status, 200)

    assert.strictEqual(await service("knowledgeFolders").get(child.id), null)
    assert.strictEqual(await service("knowledgeItems").get(document.id), null)

    const items = await client.knowledge.listKnowledgeItems({ handler, folderId: child.id })
    assert.strictEqual(items.status, 404)
  })

  void it("an organization member reads the organization space but can't write to it", async() => {
    await loginAs(fixture.member.email)
    try {
      const list = await client.knowledge.listKnowledgeFolders({ handler })
      assert.strictEqual(list.status, 200)

      const create = await client.knowledge.createKnowledgeFolder({ handler, name: "Not allowed" })
      assert.strictEqual(create.status, 403)
    } finally {
      await loginAs(fixture.admin.email)
    }
  })

  void it("countKnowledgeFolderContents:200 counts the whole subtree, without pending documents", async() => {
    const { data: parent } = await client.knowledge.createKnowledgeFolder({ handler, name: "Handbooks" })
    const { data: child } = await client.knowledge.createKnowledgeFolder({ handler, parentId: parent.id, name: "Engineering" })
    await uploadDocument(handler, child.id, "on-call.txt", "Rotate weekly.")
    await client.knowledge.createKnowledgeDocument({ handler, folderId: parent.id, title: "never-uploaded.txt", mimeType: "text/plain", size: 5 })

    const { status, data } = await client.knowledge.countKnowledgeFolderContents({ handler, folderId: parent.id })
    assert.strictEqual(status, 200)
    assert.deepStrictEqual(data, { folders: 1, items: 1 })

    const missing = await client.knowledge.countKnowledgeFolderContents({ handler, folderId: -1 })
    assert.strictEqual(missing.status, 404)
  })

  void it("article: created, listed without its content, read and edited with it", async() => {
    const { data: folder } = await client.knowledge.createKnowledgeFolder({ handler, name: "Guides" })
    const created = await client.knowledge.createKnowledgeArticle({ handler, folderId: folder.id, title: "  Onboarding  ", content: "# Day one" })
    assert.strictEqual(created.status, 200)
    assert.strictEqual(created.data.type, "ARTICLE")
    assert.strictEqual(created.data.title, "Onboarding")
    assert.strictEqual(created.data.content, "# Day one")
    assert.strictEqual(created.data.author?.id, fixture.admin.id)
    const itemId = created.data.id

    const { data: listed } = await client.knowledge.listKnowledgeItems({ handler, folderId: folder.id })
    assert.deepStrictEqual(listed.items.map(({ id }) => id), [itemId])
    assert.ok(listed.items.every(item => !("content" in item)))

    const updated = await client.knowledge.updateKnowledgeArticle({ handler, itemId, title: "Onboarding v2", content: "# Day one\n\nMeet the team." })
    assert.strictEqual(updated.status, 200)
    assert.strictEqual(updated.data.title, "Onboarding v2")

    const read = await client.knowledge.getKnowledgeArticle({ handler, itemId })
    assert.strictEqual(read.status, 200)
    assert.strictEqual(read.data.content, "# Day one\n\nMeet the team.")

    const count = await client.knowledge.countKnowledgeFolderContents({ handler, folderId: folder.id })
    assert.deepStrictEqual(count.data, { folders: 0, items: 1 })
  })

  void it("article:400 on blank content, 404 when getting a document as an article", async() => {
    const blank = await client.knowledge.createKnowledgeArticle({ handler, title: "Empty", content: "  \n " })
    assert.strictEqual(blank.status, 400)

    const document = await uploadDocument(handler, null, "not-an-article.txt", "Plain text.")
    const { status } = await client.knowledge.getKnowledgeArticle({ handler, itemId: document.id })
    assert.strictEqual(status, 404)
  })

  void it("createKnowledgeWebsite:200 on an http(s) URL, 400 on any other scheme", async() => {
    const created = await client.knowledge.createKnowledgeWebsite({ handler, title: "Status page", url: "https://status.example.com/" })
    assert.strictEqual(created.status, 200)
    assert.strictEqual(created.data.type, "WEBSITE")
    assert.strictEqual(created.data.url, "https://status.example.com/")

    for (const url of ["javascript:alert(1)", "ftp://example.com", "example.com"]) {
      const { status } = await client.knowledge.createKnowledgeWebsite({ handler, title: "Bad link", url })
      assert.strictEqual(status, 400, url)
    }
  })

  void it("an organization member can't write articles or websites in the organization space", async() => {
    await loginAs(fixture.member.email)
    try {
      const article = await client.knowledge.createKnowledgeArticle({ handler, title: "Not allowed", content: "Nope" })
      assert.strictEqual(article.status, 403)

      const website = await client.knowledge.createKnowledgeWebsite({ handler, title: "Not allowed", url: "https://example.com" })
      assert.strictEqual(website.status, 403)
    } finally {
      await loginAs(fixture.admin.email)
    }
  })

  // The fixture's member administers a "Knowledge desk" department; a third person is only an org member.
  void it("moveKnowledgeItem:200 into a folder and back to the root, 404 on a folder of another space", async() => {
    const { data: folder } = await client.knowledge.createKnowledgeFolder({ handler, name: "Move target" })
    const { data: article } = await client.knowledge.createKnowledgeArticle({ handler, title: "Movable", content: "Text." })

    const moved = await client.knowledge.moveKnowledgeItem({ handler, itemId: article.id, folderId: folder.id })
    assert.strictEqual(moved.status, 200)
    assert.strictEqual(moved.data.folderId, folder.id)

    const back = await client.knowledge.moveKnowledgeItem({ handler, itemId: article.id, folderId: null })
    assert.strictEqual(back.data.folderId, null)

    const { data: department } = await client.departments.createDepartment({ handler, name: "Move desk" })
    const { data: otherFolder } = await client.knowledge.createKnowledgeFolder({ handler: { targetDepartmentId: department.id }, name: "Elsewhere" })
    const across = await client.knowledge.moveKnowledgeItem({ handler, itemId: article.id, folderId: otherFolder.id })
    assert.strictEqual(across.status, 404)
  })

  void it("moveKnowledgeFolder:200 under another folder; 400 inside itself; 409 on a sibling's name there", async() => {
    const { data: parent } = await client.knowledge.createKnowledgeFolder({ handler, name: "Move parent" })
    const { data: child } = await client.knowledge.createKnowledgeFolder({ handler, name: "Move child" })

    const moved = await client.knowledge.moveKnowledgeFolder({ handler, folderId: child.id, parentId: parent.id })
    assert.strictEqual(moved.status, 200)
    assert.strictEqual(moved.data.parentId, parent.id)

    const cycle = await client.knowledge.moveKnowledgeFolder({ handler, folderId: parent.id, parentId: child.id })
    assert.strictEqual(cycle.status, 400)

    await client.knowledge.createKnowledgeFolder({ handler, name: "MOVE CHILD" })
    const clash = await client.knowledge.moveKnowledgeFolder({ handler, folderId: child.id, parentId: null })
    assert.strictEqual(clash.status, 409)
  })

  void it("renameKnowledgeItem:200 renames a document; updateKnowledgeWebsite:200 changes a website, 400 on a non-http URL", async() => {
    const document = await uploadDocument(handler, null, "draft-name.txt", "Body.")
    const renamed = await client.knowledge.renameKnowledgeItem({ handler, itemId: document.id, title: "  Final name.txt  " })
    assert.strictEqual(renamed.status, 200)
    assert.strictEqual(renamed.data.title, "Final name.txt")

    const { data: website } = await client.knowledge.createKnowledgeWebsite({ handler, title: "Docs", url: "https://old.example.com" })
    const updated = await client.knowledge.updateKnowledgeWebsite({ handler, itemId: website.id, title: "New docs", url: "https://new.example.com" })
    assert.strictEqual(updated.status, 200)
    assert.deepStrictEqual({ title: updated.data.title, url: updated.data.url }, { title: "New docs", url: "https://new.example.com" })

    const unsafe = await client.knowledge.updateKnowledgeWebsite({ handler, itemId: website.id, title: "Bad", url: "javascript:alert(1)" })
    assert.strictEqual(unsafe.status, 400)

    const notAWebsite = await client.knowledge.updateKnowledgeWebsite({ handler, itemId: document.id, title: "No", url: "https://example.com" })
    assert.strictEqual(notAWebsite.status, 404)
  })

  void describe("in a department space", () => {
    let departmentHandler: { targetDepartmentId: number }
    let outsider: Awaited<ReturnType<typeof addOrganizationMember>>

    before(async() => {
      const created = await client.departments.createDepartment({ handler, name: "Knowledge desk" })
      assert.strictEqual(created.status, 200, "setup: creating the Knowledge desk department")
      departmentHandler = { targetDepartmentId: created.data.id }
      await client.organizations.setOrganizationUserDepartments({
        handler,
        userId: fixture.member.id,
        departments: [{ departmentId: created.data.id, role: "ADMIN" }],
      })
      outsider = await addOrganizationMember(fixture.organizationId, "knowledge-outsider")
    })

    after(async() => {
      await loginAs(fixture.admin.email)
    })

    void it("its admin writes, and the folder lives in the department", async() => {
      await loginAs(fixture.member.email)
      const { status, data } = await client.knowledge.createKnowledgeFolder({ handler: departmentHandler, name: "Runbooks" })
      assert.strictEqual(status, 200)
      assert.strictEqual(data.departmentId, departmentHandler.targetDepartmentId)
      assert.strictEqual(data.organizationId, fixture.organizationId)
    })

    void it("an organization admin reads it without being a member", async() => {
      await loginAs(fixture.admin.email)
      const { status, data } = await client.knowledge.listKnowledgeFolders({ handler: departmentHandler })
      assert.strictEqual(status, 200)
      assert.ok(data.some(({ name }) => name === "Runbooks"))
    })

    void it("an organization member outside the department can't read it", async() => {
      await loginAs(outsider.email)
      const { status } = await client.knowledge.listKnowledgeFolders({ handler: departmentHandler })
      assert.strictEqual(status, 403)
    })

    void it("a folder of the organization space is 404 from the department space", async() => {
      await loginAs(fixture.admin.email)
      const { data: orgFolder } = await client.knowledge.createKnowledgeFolder({ handler, name: "Organization only" })
      const { status } = await client.knowledge.renameKnowledgeFolder({ handler: departmentHandler, folderId: orgFolder.id, name: "Moved" })
      assert.strictEqual(status, 404)
    })

    void it("an article of the organization space is 404 from the department space", async() => {
      await loginAs(fixture.admin.email)
      const { data: article } = await client.knowledge.createKnowledgeArticle({ handler, title: "Organization article", content: "Org only." })

      const read = await client.knowledge.getKnowledgeArticle({ handler: departmentHandler, itemId: article.id })
      assert.strictEqual(read.status, 404)

      const update = await client.knowledge.updateKnowledgeArticle({ handler: departmentHandler, itemId: article.id, title: "Moved", content: "Moved." })
      assert.strictEqual(update.status, 404)
    })

    void describe("searchKnowledge", () => {
      let departmentFolderId: number
      let orgFolderId: number
      let departmentDocumentId: number
      let pendingDocumentId: number

      before(async() => {
        await loginAs(fixture.admin.email)
        const departmentFolder = await client.knowledge.createKnowledgeFolder({ handler: departmentHandler, name: "Zebra manuals" })
        departmentFolderId = departmentFolder.data.id
        const orgFolder = await client.knowledge.createKnowledgeFolder({ handler, name: "Zebra policies" })
        orgFolderId = orgFolder.data.id
        departmentDocumentId = (await uploadDocument(departmentHandler, null, "zebra-guide.txt", "Feed twice a day.")).id
        const pending = await client.knowledge.createKnowledgeDocument({
          handler: departmentHandler,
          title: "zebra-pending.txt",
          mimeType: "text/plain",
          size: 5,
        })
        pendingDocumentId = pending.data.item.id
      })

      void it("an organization admin finds matches in every space, without pending documents", async() => {
        await loginAs(fixture.admin.email)
        const { status, data } = await client.knowledge.searchKnowledge({ handler, q: "  ZEBRA ", nItems: 100 })
        assert.strictEqual(status, 200)

        const folderIds = data.folders.map(({ id }) => id)
        assert.ok(folderIds.includes(departmentFolderId))
        assert.ok(folderIds.includes(orgFolderId))

        const itemIds = data.items.map(({ id }) => id)
        assert.ok(itemIds.includes(departmentDocumentId))
        assert.ok(!itemIds.includes(pendingDocumentId))
      })

      void it("an organization member outside the department only finds the organization space", async() => {
        await loginAs(outsider.email)
        const { status, data } = await client.knowledge.searchKnowledge({ handler, q: "zebra", nItems: 100 })
        assert.strictEqual(status, 200)
        assert.deepStrictEqual(data.folders.map(({ id }) => id), [orgFolderId])
        assert.deepStrictEqual(data.items, [])
      })

      void it("treats % and _ as plain characters", async() => {
        await loginAs(fixture.admin.email)
        const { status, data } = await client.knowledge.searchKnowledge({ handler, q: "zeb%a", nItems: 100 })
        assert.strictEqual(status, 200)
        assert.deepStrictEqual(data.folders, [])
        assert.deepStrictEqual(data.items, [])
      })

      void it("matches an article on its content and a website on its URL", async() => {
        await loginAs(fixture.admin.email)
        const { data: article } = await client.knowledge.createKnowledgeArticle({ handler, title: "Animal care", content: "Groom the okapi weekly." })
        const { data: website } = await client.knowledge.createKnowledgeWebsite({ handler, title: "Zoo", url: "https://okapi.example.com" })

        const { status, data } = await client.knowledge.searchKnowledge({ handler, q: "okapi", nItems: 100 })
        assert.strictEqual(status, 200)
        assert.deepStrictEqual(data.items.map(({ id }) => id).sort(), [article.id, website.id].sort())
      })
    })
  })
})
