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
  void it("drafts: only those who write the space see them, search never does, until published", async() => {
    const word = uniqueWord("draft")
    const { data: draft } = await client.knowledge.createKnowledgeArticle({ handler, title: "Upcoming", content: `The ${word} plan.`, isDraft: true })
    assert.strictEqual(draft.isDraft, true)
    await waitForIndexing(handler, draft.id)

    const adminSearch = await client.knowledge.semanticSearchKnowledge({ handler, q: word })
    assert.ok(!adminSearch.data.items.some(({ id }) => id === draft.id), "search leaves drafts out, even for their writers")

    await loginAs(fixture.member.email)
    const listed = await client.knowledge.listKnowledgeItems({ handler, nItems: 100 })
    assert.ok(!listed.data.items.some(({ id }) => id === draft.id))
    assert.strictEqual((await client.knowledge.getKnowledgeArticle({ handler, itemId: draft.id })).status, 404)

    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.knowledge.getKnowledgeArticle({ handler, itemId: draft.id })).status, 200)
    const published = await client.knowledge.updateKnowledgeArticle({ handler, itemId: draft.id, title: "Upcoming", content: `The ${word} plan.`, isDraft: false })
    assert.strictEqual(published.data.isDraft, false)
    await waitForIndexing(handler, draft.id)

    await loginAs(fixture.member.email)
    assert.strictEqual((await client.knowledge.getKnowledgeArticle({ handler, itemId: draft.id })).status, 200)
    const found = await client.knowledge.semanticSearchKnowledge({ handler, q: word })
    assert.ok(found.data.items.some(({ id }) => id === draft.id))
    await loginAs(fixture.admin.email)
  })

  void it("createIssueArticleDraft: a draft in the department from the issue, once; only for department admins", async() => {
    const { data: department } = await client.departments.createDepartment({ handler, name: "Article desk", template: "SUPPORT" })
    const departmentHandler = { targetDepartmentId: department.id }
    const typeId = (await client.issueTypes.listIssueTypes({ handler: departmentHandler })).data.find(type => !type.hasRequester)?.id ?? 0
    const { data: issue } = await client.issues.createIssue({
      handler: departmentHandler,
      title: "Printer jams on duplex",
      description: "Every duplex job jams after page 2.",
      typeId,
      priority: "MEDIUM",
    })
    const issueHandler = { targetIssueId: issue.id }
    const { data: item } = await client.issues.createIssueChecklistItem({ handler: issueHandler, issueId: issue.id, text: "Replace the roller" })
    await client.issues.setIssueChecklistItemDone({ handler: issueHandler, issueId: issue.id, itemId: item.id, done: true })
    await client.issues.postIssueMessage({ handler: issueHandler, issueId: issue.id, body: "Roller replaced, works now.", internal: true })

    const { status, data } = await client.issues.createIssueArticleDraft({ handler: issueHandler, issueId: issue.id })
    assert.strictEqual(status, 200)
    assert.strictEqual(data.created, true)
    const { article } = data
    assert.strictEqual(article.title, "Printer jams on duplex")
    assert.strictEqual(article.isDraft, true)
    assert.strictEqual(article.departmentId, department.id)
    assert.strictEqual(article.sourceIssueId, issue.id)
    assert.match(article.content, /## Problem\n\nEvery duplex job jams after page 2\./)
    assert.match(article.content, /## What was done\n\n- Replace the roller/)
    assert.match(article.content, /internal note\n\n> Roller replaced, works now\./)
    assert.match(article.content, new RegExp(`/dashboard/issues/${issue.id}\\)`))

    const again = await client.issues.createIssueArticleDraft({ handler: issueHandler, issueId: issue.id })
    assert.strictEqual(again.data.created, false)
    assert.strictEqual(again.data.article.id, article.id)

    // an organization member outside the department doesn't write its knowledge
    const outsider = await addOrganizationMember(fixture.organizationId, "article-outsider")
    await loginAs(outsider.email)
    assert.strictEqual((await client.issues.createIssueArticleDraft({ handler: issueHandler, issueId: issue.id })).status, 403)
    await loginAs(fixture.admin.email)
  })
  void it("getOrganizationAiUsage: indexing and searches are metered to the organization, searches to their person", async() => {
    const word = uniqueWord("meter")
    const { data: article } = await client.knowledge.createKnowledgeArticle({ handler, title: "Metered", content: `The ${word} gauge.` })
    await waitForIndexing(handler, article.id)
    await client.knowledge.semanticSearchKnowledge({ handler, q: word })
    // recording doesn't hold up the search: give it a moment
    await sleep(500)

    const { status, data } = await client.organizations.getOrganizationAiUsage({ handler })
    assert.strictEqual(status, 200)
    const of = (operation: string) => data.byOperation.find(row => row.operation === operation)
    assert.ok((of("KNOWLEDGE_INDEXING")?.calls ?? 0) >= 1)
    assert.ok((of("KNOWLEDGE_SEARCH")?.inputTokens ?? 0) >= 1)
    assert.ok(data.byUser.some(({ user }) => user.id === fixture.admin.id))
    assert.strictEqual(data.inputTokens, data.byOperation.reduce((total, row) => total + row.inputTokens, 0))

    await loginAs(fixture.member.email)
    assert.strictEqual((await client.organizations.getOrganizationAiUsage({ handler })).status, 403)
    await loginAs(fixture.admin.email)
  })
})
