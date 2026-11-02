import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import { setTimeout as sleep } from "node:timers/promises"
import { and, eq, inArray, isNotNull } from "drizzle-orm"
import client from "$sdk/client"
import { issueEmbeddingsTable } from "$schemas"
import { db } from "$utils/drizzle"
import { postgresInstance } from "$utils/drizzle/instance"
import { indexDueIssues } from "$utils/issueIndex/worker"
import { embeddingProvider } from "$utils/knowledgeIndex/embeddings"
import { indexPendingItems } from "$utils/knowledgeIndex/worker"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

// These tests expect EMBEDDING_PROVIDER=fake: its vectors match on shared words

/** Works the issue queue from here too (the dev server's worker may get there first) until every issue has its vector. */
const waitForIssueIndexing = async(issueIds: number[]) => {
  for (let attempt = 0; attempt < 30; attempt++) {
    await indexDueIssues()
    const rows = await db()
      .select({ issueId: issueEmbeddingsTable.issueId })
      .from(issueEmbeddingsTable)
      .where(and(
        inArray(issueEmbeddingsTable.issueId, issueIds),
        isNotNull(issueEmbeddingsTable.embedding),
        eq(issueEmbeddingsTable.modelId, embeddingProvider.modelId),
      ))
    if (rows.length === issueIds.length) {
      return
    }
    await sleep(300)
  }
  throw new Error("Issues weren't indexed")
}

void describe("issue indexing", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let departmentHandler: { targetDepartmentId: number }
  let typeId: number
  const ids: Record<"leaks" | "leaking" | "invoice", number> = { leaks: 0, leaking: 0, invoice: 0 }

  before(async() => {
    fixture = await createOrganizationFixture()
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name: "Machines desk",
      template: "SUPPORT",
    })
    departmentHandler = { targetDepartmentId: department.id }
    await client.organizations.setOrganizationUserDepartments({
      handler: { targetOrganizationId: fixture.organizationId },
      userId: fixture.member.id,
      departments: [{ departmentId: department.id, role: "MEMBER" }],
    })
    typeId = (await client.issueTypes.listIssueTypes({ handler: departmentHandler })).data.find(type => !type.hasRequester)?.id ?? 0

    await loginAs(fixture.member.email)
    const create = async(title: string) =>
      (await client.issues.createIssue({ handler: departmentHandler, title, typeId, priority: "MEDIUM" })).data.id
    ids.leaks = await create("Coffee machine leaks water")
    ids.leaking = await create("Coffee machine leaking water again")
    ids.invoice = await create("Invoice address wrong")
    await waitForIssueIndexing(Object.values(ids))
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("listSimilarIssues: the department's issues about the same thing, not the others", async() => {
    await loginAs(fixture.member.email)
    const { status, data } = await client.issues.listSimilarIssues({ handler: { targetIssueId: ids.leaks }, issueId: ids.leaks })
    assert.strictEqual(status, 200)
    assert.deepStrictEqual(data.items.map(({ id }) => id), [ids.leaking])
    assert.match(data.items[0]?.key ?? "", /^[A-Z]+-\d+$/)
    assert.strictEqual(data.items[0]?.status.kind, "OPEN")
  })

  void it("listSimilarIssues: nothing for someone who only sees the issue through a share", async() => {
    await loginAs(fixture.member.email)
    const guest = await addOrganizationMember(fixture.organizationId, "similar-guest")
    assert.strictEqual((await client.issues.shareIssue({ handler: departmentHandler, issueId: ids.leaks, userId: guest.id })).status, 200)

    await loginAs(guest.email)
    const { status, data } = await client.issues.listSimilarIssues({ handler: { targetIssueId: ids.leaks }, issueId: ids.leaks })
    assert.strictEqual(status, 200)
    assert.deepStrictEqual(data.items, [])
  })

  void it("findSimilarIssues: possible duplicates of an issue being written", async() => {
    await loginAs(fixture.member.email)
    const { status, data } = await client.issues.findSimilarIssues({ handler: departmentHandler, title: "water leak coffee machine" })
    assert.strictEqual(status, 200)
    assert.deepStrictEqual(data.items.map(({ id }) => id).sort(), [ids.leaks, ids.leaking].sort())
  })

  void it("listDepartmentRecurringProblems: the issues that came back, and the article that covers them", async() => {
    await loginAs(fixture.member.email)
    const before = await client.issues.listDepartmentRecurringProblems({ handler: departmentHandler })
    assert.strictEqual(before.status, 200)
    assert.deepStrictEqual(before.data.items.map(({ id, occurrences, article }) => ({ id, occurrences, article })), [
      { id: ids.leaks, occurrences: 2, article: null },
    ])

    await loginAs(fixture.admin.email)
    const organization = { targetOrganizationId: fixture.organizationId }
    const { data: article } = await client.knowledge.createKnowledgeArticle({
      handler: organization,
      title: "Coffee machine leaks water",
      content: "Tighten the coffee machine water hose.",
    })
    for (let attempt = 0; attempt < 30; attempt++) {
      await indexPendingItems()
      const { data } = await client.knowledge.listKnowledgeItems({ handler: organization, nItems: 100 })
      if (data.items.find(({ id }) => id === article.id)?.indexStatus === "INDEXED") {
        break
      }
      await sleep(300)
    }

    await loginAs(fixture.member.email)
    const covered = await client.issues.listDepartmentRecurringProblems({ handler: departmentHandler })
    const [problem] = covered.data.items
    assert.ok(problem)
    assert.strictEqual(problem.article?.id, article.id)
  })
})
