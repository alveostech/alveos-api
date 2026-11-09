import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import { setTimeout as sleep } from "node:timers/promises"
import client from "$sdk/client"
import env from "$env"
import { deleteOrphanTranscriptions } from "$jobs/orphanTranscriptions"
import { KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { createOrganizationFixture, loginAs } from "./_fixtures"

const MB = 1024 * 1024

type Handler = { targetOrganizationId: number }

// None of these calls the language model: drafts that succeed are only tried on mock transcripts (placeholder drafts),
// the others fail on a file the model can't read or find their draft already written.
void describe("knowledge document drafts", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: Handler

  /** A new folder of the organization space, so each test lists only its own items. */
  const createFolder = async(name: string) => {
    const { status, data } = await client.knowledge.createKnowledgeFolder({ handler, name })
    assert.strictEqual(status, 200, `setup: creating folder ${name}`)
    return data.id
  }

  /** Uploads `body` as a document of the folder (the bytes don't need to match the type). */
  const uploadDocument = async(folderId: number, file: { title: string, mimeType: string, body: Buffer, durationSeconds?: number, generateDraft?: boolean }) => {
    const { title, mimeType, body, durationSeconds, generateDraft } = file
    const created = await client.knowledge.createKnowledgeDocument({
      handler,
      folderId,
      title,
      mimeType: mimeType as never,
      size: body.length,
      durationSeconds,
      generateDraft,
    })
    assert.strictEqual(created.status, 200, `setup: creating document ${title}`)
    await fetch(created.data.uploadUrl, { method: "PUT", headers: { "Content-Type": mimeType }, body })
    const confirmed = await client.knowledge.confirmKnowledgeDocumentUpload({ handler, itemId: created.data.item.id })
    assert.strictEqual(confirmed.status, 200, `setup: confirming document ${title}`)
    return confirmed.data
  }

  const folderItems = async(folderId: number) => (await client.knowledge.listKnowledgeItems({ handler, folderId })).data.items

  /** Polls the folder as the app does until the item matches `done`. */
  const waitFor = async(folderId: number, itemId: number, done: (item: Awaited<ReturnType<typeof folderItems>>[number]) => boolean) => {
    for (let attempt = 0; attempt < 60; attempt++) {
      const item = (await folderItems(folderId)).find(({ id }) => id === itemId)
      if (item && done(item)) {
        return item
      }
      await sleep(500)
    }
    throw new Error(`Item ${itemId} never got there`)
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    handler = { targetOrganizationId: fixture.organizationId }
    await loginAs(fixture.admin.email)
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("takes images and recordings as documents, each with its own limits", async() => {
    const create = (mimeType: string, size: number, durationSeconds?: number) =>
      client.knowledge.createKnowledgeDocument({ handler, title: "file", mimeType: mimeType as never, size, durationSeconds })

    assert.strictEqual((await create("image/png", MB)).status, 200)
    assert.strictEqual((await create("image/png", 5 * MB + 1)).status, 400)
    assert.strictEqual((await create("application/pdf", 26 * MB)).status, 400)
    // a recording needs its duration, up to two hours
    assert.strictEqual((await create("audio/mpeg", MB)).status, 400)
    assert.strictEqual((await create("audio/mpeg", MB, 2 * 60 * 60 + 1)).status, 400)
    const recording = await create("video/mp4", 2 * 1024 * MB, 60)
    assert.strictEqual(recording.status, 200)
    assert.strictEqual(recording.data.item.durationSeconds, 60)
    assert.strictEqual(recording.data.item.draftStatus, null)
  })

  void it("an image is indexed with nothing to search but its title", async() => {
    const folderId = await createFolder("Screenshots")
    const image = await uploadDocument(folderId, { title: "settings.png", mimeType: "image/png", body: Buffer.from("not really a png") })

    const indexed = await waitFor(folderId, image.id, item => item.indexStatus !== "PENDING")
    assert.strictEqual(indexed.indexStatus, "INDEXED")
    assert.strictEqual(indexed.indexError, null)
  })

  void it("a draft of a file it can't read fails as unsupported, and the document stays", async() => {
    const folderId = await createFolder("Unreadable")
    const document = await uploadDocument(folderId, { title: "scan.pdf", mimeType: "application/pdf", body: Buffer.from("not a pdf"), generateDraft: true })
    assert.strictEqual(document.draftStatus, "PROCESSING")

    const failed = await waitFor(folderId, document.id, item => item.draftStatus !== "PROCESSING")
    assert.strictEqual(failed.draftStatus, "FAILED")
    assert.strictEqual(failed.draftFailure, "UNSUPPORTED")
    assert.deepStrictEqual((await folderItems(folderId)).map(({ id }) => id), [document.id])
  })

  void it("generateKnowledgeDocumentDraft: a draft already written is kept, once per document", async() => {
    const folderId = await createFolder("Written")
    const document = await uploadDocument(folderId, { title: "notes.txt", mimeType: "text/plain", body: Buffer.from("How to reset the grinder") })
    assert.strictEqual(document.draftStatus, null)
    await service("knowledgeItems").insert({
      organizationId: fixture.organizationId,
      folderId,
      type: KNOWLEDGE_ITEM_TYPE.ARTICLE,
      title: "Resetting the grinder",
      content: "Hold the button.",
      isDraft: true,
      sourceDocumentId: document.id,
    })

    const { status, data } = await client.knowledge.generateKnowledgeDocumentDraft({ handler, itemId: document.id })
    assert.strictEqual(status, 200)
    assert.strictEqual(data.draftStatus, "DONE")
    const articles = (await folderItems(folderId)).filter(({ type }) => type === "ARTICLE")
    assert.deepStrictEqual(articles.map(({ sourceDocumentId, isDraft }) => [sourceDocumentId, isDraft]), [[document.id, true]])
  })

  void it("generateKnowledgeDocumentDraft: only documents of the space, only for those who write it", async() => {
    const folderId = await createFolder("Guarded")
    const document = await uploadDocument(folderId, { title: "guide.txt", mimeType: "text/plain", body: Buffer.from("A guide") })
    const { data: article } = await client.knowledge.createKnowledgeArticle({ handler, folderId, title: "An article", content: "Text", isDraft: false })

    assert.strictEqual((await client.knowledge.generateKnowledgeDocumentDraft({ handler, itemId: article.id })).status, 404)
    assert.strictEqual((await client.knowledge.generateKnowledgeDocumentDraft({ handler, itemId: 0 })).status, 404)

    await loginAs(fixture.member.email)
    try {
      // members read the organization space, only admins write it
      assert.strictEqual((await client.knowledge.generateKnowledgeDocumentDraft({ handler, itemId: document.id })).status, 403)
    } finally {
      await loginAs(fixture.admin.email)
    }
  })

  // Recordings are transcribed by the API's job with the mock transcriber (TRANSCRIBER=mock, else these are skipped):
  // a mock transcript gets a placeholder draft, so the model isn't called.
  void describe("recordings", { skip: env.TRANSCRIBER !== "mock" && "the API must run with TRANSCRIBER=mock" }, () => {
    const uploadRecording = (folderId: number, generateDraft: boolean) =>
      uploadDocument(folderId, { title: "call.mp3", mimeType: "audio/mpeg", body: Buffer.from("ID3 not really an mp3"), durationSeconds: 45, generateDraft })

    void it("is transcribed, indexed by its transcript, and drafted next to it", async() => {
      const folderId = await createFolder("Calls")
      const recording = await uploadRecording(folderId, true)

      const drafted = await waitFor(folderId, recording.id, item => item.draftStatus !== "PROCESSING" && item.indexStatus !== "PENDING")
      assert.strictEqual(drafted.draftStatus, "DONE")
      assert.strictEqual(drafted.indexStatus, "INDEXED")

      const [draft] = (await folderItems(folderId)).filter(({ type }) => type === "ARTICLE")
      assert.strictEqual(draft?.sourceDocumentId, recording.id)
      assert.strictEqual(draft.isDraft, true)
      assert.strictEqual(draft.author?.id, fixture.admin.id)
      const { data: opened } = await client.knowledge.getKnowledgeArticle({ handler, itemId: draft.id })
      assert.ok(opened.content.includes("real transcription isn't available yet"))
    })

    void it("is drafted later when asked, from the transcript it already has", async() => {
      const folderId = await createFolder("Later calls")
      const recording = await uploadRecording(folderId, false)
      await waitFor(folderId, recording.id, item => item.indexStatus !== "PENDING")

      const asked = await client.knowledge.generateKnowledgeDocumentDraft({ handler, itemId: recording.id })
      assert.strictEqual(asked.status, 200)
      assert.strictEqual(asked.data.draftStatus, "PROCESSING")
      assert.strictEqual((await waitFor(folderId, recording.id, item => item.draftStatus !== "PROCESSING")).draftStatus, "DONE")
    })

    void it("leaves its transcription to the nightly cleanup once deleted", async() => {
      const folderId = await createFolder("Deleted calls")
      const recording = await uploadRecording(folderId, false)
      const { transcriptionId } = await service("knowledgeItems").getOrFail(recording.id)
      assert.ok(transcriptionId)

      assert.strictEqual((await client.knowledge.deleteKnowledgeItem({ handler, itemId: recording.id })).status, 200)
      await deleteOrphanTranscriptions(new Date(Date.now() + 2 * 60 * 60 * 1000))
      assert.strictEqual(await service("transcriptions").get(transcriptionId), null)
    })
  })
})
