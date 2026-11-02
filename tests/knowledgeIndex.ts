import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import { setTimeout as sleep } from "node:timers/promises"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { chunkText } from "$utils/knowledgeIndex/chunk"
import { indexPendingItems } from "$utils/knowledgeIndex/worker"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

// These tests expect EMBEDDING_PROVIDER=fake: its vectors match on shared words, so a made-up word finds its item

type SpaceHandler = { targetOrganizationId: number } | { targetDepartmentId: number }

/** Creates a document, PUTs its content to the presigned URL and confirms the upload. */
const uploadDocument = async(handler: SpaceHandler, title: string, mimeType: "text/plain" | "application/pdf", content: string) => {
  const created = await client.knowledge.createKnowledgeDocument({ handler, title, mimeType, size: Buffer.byteLength(content) })
  assert.strictEqual(created.status, 200, `setup: creating document ${title}`)
  const upload = await fetch(created.data.uploadUrl, { method: "PUT", headers: { "Content-Type": mimeType }, body: content })
  assert.strictEqual(upload.status, 200, `setup: uploading document ${title}`)
  const confirmed = await client.knowledge.confirmKnowledgeDocumentUpload({ handler, itemId: created.data.item.id })
  assert.strictEqual(confirmed.status, 200, `setup: confirming document ${title}`)
  return confirmed.data
}

/**
 * Waits until the item at the root of `handler`'s space leaves PENDING, working the queue from here too
 * (the dev server's worker may take it first, either is fine). Resolves to the item as listed.
 */
const waitForIndexing = async(handler: SpaceHandler, itemId: number) => {
  for (let attempt = 0; attempt < 30; attempt++) {
    await indexPendingItems()
    const { data } = await client.knowledge.listKnowledgeItems({ handler, nItems: 100 })
    const item = data.items.find(({ id }) => id === itemId)
    if (item && item.indexStatus !== "PENDING") {
      return item
    }
    await sleep(500)
  }
  throw new Error(`Item ${itemId} was still PENDING`)
}

// a word no other test (or earlier run) has used
const uniqueWord = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

void describe("knowledge indexing", () => {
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

  void describe("chunkText", () => {
    void it("follows the headings, with the title and heading path in front of the embedded text", () => {
      const chunks = chunkText({ title: "Travel policy", body: "Intro text.\n\n# Reimbursements\n\nThe limit is 50.\n\n## Meals\n\nLunch only." })
      assert.deepStrictEqual(chunks.map(({ headingPath, text }) => ({ headingPath, text })), [
        { headingPath: null, text: "Intro text." },
        { headingPath: "Reimbursements", text: "The limit is 50." },
        { headingPath: "Reimbursements › Meals", text: "Lunch only." },
      ])
      assert.strictEqual(chunks[2]?.embeddedText, "Travel policy › Reimbursements › Meals\n\nLunch only.")
    })

    void it("splits a long section into overlapping chunks, and ignores # inside code fences", () => {
      const paragraph = "word ".repeat(300).trim()
      const chunks = chunkText({ title: "Long", body: `${paragraph}\n\n${paragraph}\n\n\`\`\`\n# not a heading\n\`\`\`` })
      assert.ok(chunks.length >= 2)
      assert.ok(chunks.every(({ headingPath }) => headingPath === null))
      assert.ok(chunks.every(({ text }) => text.length <= 2_400))
    })
  })

  void it("indexes a new article, and semantic search finds it by a word of its content with the passage", async() => {
    const word = uniqueWord("quokka")
    const { data: article } = await client.knowledge.createKnowledgeArticle({ handler, title: "Wildlife", content: `# Habitat\n\nThe ${word} lives on islands.` })
    assert.strictEqual(article.indexStatus, "PENDING")

    const indexed = await waitForIndexing(handler, article.id)
    assert.strictEqual(indexed.indexStatus, "INDEXED")
    assert.ok(indexed.indexedTimestamp)

    const { status, data } = await client.knowledge.semanticSearchKnowledge({ handler, q: word })
    assert.strictEqual(status, 200)
    const result = data.items.find(({ id }) => id === article.id)
    assert.ok(result, "the article is found")
    assert.deepStrictEqual(result.snippets[0], { headingPath: "Habitat", text: `The ${word} lives on islands.` })
  })

  void it("re-indexes an edited article: the new words are found, the old ones aren't", async() => {
    const oldWord = uniqueWord("old")
    const newWord = uniqueWord("new")
    const { data: article } = await client.knowledge.createKnowledgeArticle({ handler, title: "Edited", content: `About ${oldWord}.` })
    await waitForIndexing(handler, article.id)

    const { data: updated } = await client.knowledge.updateKnowledgeArticle({ handler, itemId: article.id, title: "Edited", content: `About ${newWord}.` })
    assert.strictEqual(updated.indexStatus, "PENDING")
    await waitForIndexing(handler, article.id)

    const found = await client.knowledge.semanticSearchKnowledge({ handler, q: newWord })
    assert.ok(found.data.items.some(({ id }) => id === article.id))
    const gone = await client.knowledge.semanticSearchKnowledge({ handler, q: oldWord })
    assert.ok(!gone.data.items.some(({ id }) => id === article.id))
  })

  void it("indexes a text document once its upload is confirmed", async() => {
    const word = uniqueWord("tapir")
    // short: with the fake vectors, every other word of the chunk lowers the similarity to the query
    const document = await uploadDocument(handler, "notes.txt", "text/plain", `The ${word} sleeps.`)

    assert.strictEqual((await waitForIndexing(handler, document.id)).indexStatus, "INDEXED")
    // a document has no keyword-searchable content: only its indexed passage can match
    const { data } = await client.knowledge.semanticSearchKnowledge({ handler, q: word })
    assert.ok(data.items.some(({ id }) => id === document.id))
  })

  void it("marks an unreadable PDF FAILED with a readable reason", async() => {
    const document = await uploadDocument(handler, "broken.pdf", "application/pdf", "not really a pdf")

    const failed = await waitForIndexing(handler, document.id)
    assert.strictEqual(failed.indexStatus, "FAILED")
    assert.strictEqual(failed.indexError, "The PDF can't be read")
  })

  void it("reindexKnowledgeItem:200 queues the item again without changing its last edit, 404 on a website", async() => {
    const { data: article } = await client.knowledge.createKnowledgeArticle({ handler, title: "Requeued", content: "Some text." })
    const indexed = await waitForIndexing(handler, article.id)

    const { status, data } = await client.knowledge.reindexKnowledgeItem({ handler, itemId: article.id })
    assert.strictEqual(status, 200)
    assert.strictEqual(data.indexStatus, "PENDING")
    assert.strictEqual(data.updateTimestamp, indexed.updateTimestamp)
    assert.strictEqual((await waitForIndexing(handler, article.id)).indexStatus, "INDEXED")

    const { data: website } = await client.knowledge.createKnowledgeWebsite({ handler, title: "Site", url: "https://example.com" })
    const notIndexable = await client.knowledge.reindexKnowledgeItem({ handler, itemId: website.id })
    assert.strictEqual(notIndexable.status, 404)
  })

  void it("semanticSearchKnowledge only finds a department's items for those who read it", async() => {
    const { data: department } = await client.departments.createDepartment({ handler, name: "Indexing desk" })
    const departmentHandler = { targetDepartmentId: department.id }
    const word = uniqueWord("secret")
    const { data: article } = await client.knowledge.createKnowledgeArticle({ handler: departmentHandler, title: "Internal", content: `The ${word} plan.` })
    await waitForIndexing(departmentHandler, article.id)

    const admin = await client.knowledge.semanticSearchKnowledge({ handler, q: word })
    assert.ok(admin.data.items.some(({ id }) => id === article.id))

    const outsider = await addOrganizationMember(fixture.organizationId, "indexing-outsider")
    await loginAs(outsider.email)
    const { status, data } = await client.knowledge.semanticSearchKnowledge({ handler, q: word })
    assert.strictEqual(status, 200)
    assert.ok(!data.items.some(({ id }) => id === article.id))
    await loginAs(fixture.admin.email)
  })
  void it("listIssueRelatedKnowledge: the viewer's readable knowledge closest to the issue", async() => {
    const word = uniqueWord("router")
    const { data: department } = await client.departments.createDepartment({ handler, name: "Related desk", template: "SUPPORT" })
    const departmentHandler = { targetDepartmentId: department.id }
    const { data: orgArticle } = await client.knowledge.createKnowledgeArticle({ handler, title: "Reset", content: `The ${word} reset procedure.` })
    const { data: departmentArticle } = await client.knowledge.createKnowledgeArticle({ handler: departmentHandler, title: "Reset", content: `Internal ${word} reset notes.` })
    await waitForIndexing(handler, orgArticle.id)
    await waitForIndexing(departmentHandler, departmentArticle.id)

    const typeId = (await client.issueTypes.listIssueTypes({ handler: departmentHandler })).data.find(type => !type.hasRequester)?.id ?? 0
    const { data: issue } = await client.issues.createIssue({ handler: departmentHandler, title: `${word} reset`, typeId, priority: "MEDIUM" })

    const { status, data } = await client.issues.listIssueRelatedKnowledge({ handler: departmentHandler, issueId: issue.id })
    assert.strictEqual(status, 200)
    const ids = data.items.map(({ id }) => id)
    assert.ok(ids.includes(orgArticle.id) && ids.includes(departmentArticle.id))
    assert.ok(data.items[0]?.snippets.length)

    // shared with someone outside the department: they see the issue, not the department's knowledge
    const guest = await addOrganizationMember(fixture.organizationId, "related-guest")
    assert.strictEqual((await client.issues.shareIssue({ handler: departmentHandler, issueId: issue.id, userId: guest.id })).status, 200)
    await loginAs(guest.email)
    const shared = await client.issues.listIssueRelatedKnowledge({ handler: { targetIssueId: issue.id }, issueId: issue.id })
    assert.strictEqual(shared.status, 200)
    const sharedIds = shared.data.items.map(({ id }) => id)
    assert.ok(sharedIds.includes(orgArticle.id))
    assert.ok(!sharedIds.includes(departmentArticle.id))
    await loginAs(fixture.admin.email)
  })
})
