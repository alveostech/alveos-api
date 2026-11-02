import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import { setTimeout as sleep } from "node:timers/promises"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { indexDueIssues } from "$utils/issueIndex/worker"
import { indexPendingItems } from "$utils/knowledgeIndex/worker"
import { createOrganizationFixture, loginAs } from "./_fixtures"

// These tests expect EMBEDDING_PROVIDER=fake: its vectors match on shared words

void describe("project knowledge", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let organization: { targetOrganizationId: number }
  let departmentHandler: { targetDepartmentId: number }
  let projectHandler: { targetProjectId: number }
  let orgArticleId: number
  let departmentArticleId: number

  const indexKnowledge = async(handler: { targetOrganizationId: number } | { targetDepartmentId: number }, itemId: number) => {
    for (let attempt = 0; attempt < 30; attempt++) {
      await indexPendingItems()
      const { data } = await client.knowledge.listKnowledgeItems({ handler, nItems: 100 })
      if (data.items.find(({ id }) => id === itemId)?.indexStatus === "INDEXED") {
        return
      }
      await sleep(300)
    }
    throw new Error(`Item ${itemId} wasn't indexed`)
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    organization = { targetOrganizationId: fixture.organizationId }
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({ handler: organization, name: "Rollout desk", template: "SUPPORT" })
    departmentHandler = { targetDepartmentId: department.id }
    // the member is in the project, not in the department: they can't read its knowledge
    const { data: project } = await client.projects.createProject({
      handler: departmentHandler,
      name: "Grinder rollout",
      members: [{ userId: fixture.admin.id, role: "ADMIN" }, { userId: fixture.member.id, role: "MEMBER" }],
    })
    projectHandler = { targetProjectId: project.id }

    orgArticleId = (await client.knowledge.createKnowledgeArticle({ handler: organization, title: "Grinder calibration", content: "Calibrate the grinder burrs weekly." })).data.id
    departmentArticleId = (await client.knowledge.createKnowledgeArticle({ handler: departmentHandler, title: "Grinder internals", content: "Grinder burrs and motor notes." })).data.id
    await indexKnowledge(organization, orgArticleId)
    await indexKnowledge(departmentHandler, departmentArticleId)
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("link/unlink: admins link what they read; members see only what they read, the rest is counted", async() => {
    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.projects.linkProjectKnowledgeItem({ handler: projectHandler, itemId: orgArticleId })).status, 200)
    const linked = await client.projects.linkProjectKnowledgeItem({ handler: projectHandler, itemId: departmentArticleId })
    assert.strictEqual(linked.status, 200)
    assert.deepStrictEqual(linked.data.items.map(({ item }) => item.id).sort(), [orgArticleId, departmentArticleId].sort())
    assert.strictEqual(linked.data.items.find(({ item }) => item.id === departmentArticleId)?.department?.name, "Rollout desk")

    await loginAs(fixture.member.email)
    const { status, data } = await client.projects.listProjectKnowledge({ handler: projectHandler })
    assert.strictEqual(status, 200)
    assert.deepStrictEqual(data.items.map(({ item }) => item.id), [orgArticleId])
    assert.strictEqual(data.hiddenCount, 1)
    // a member doesn't manage the project's knowledge
    assert.strictEqual((await client.projects.unlinkProjectKnowledgeItem({ handler: projectHandler, itemId: orgArticleId })).status, 403)

    await loginAs(fixture.admin.email)
    const unlinked = await client.projects.unlinkProjectKnowledgeItem({ handler: projectHandler, itemId: departmentArticleId })
    assert.deepStrictEqual(unlinked.data.items.map(({ item }) => item.id), [orgArticleId])
  })

  void it("listProjectKnowledgeSuggestions: items to link from recent issues, articles to write from closed ones", async() => {
    await loginAs(fixture.admin.email)
    const typeId = (await client.issueTypes.listIssueTypes({ handler: departmentHandler })).data.find(type => !type.hasRequester)?.id ?? 0
    const doneStatus = (await client.issueStatuses.listIssueStatuses({ handler: departmentHandler })).data.find(status => status.kind === "DONE")?.id ?? 0
    const create = async(title: string) =>
      (await client.issues.createIssue({ handler: departmentHandler, title, typeId, priority: "MEDIUM", projectId: projectHandler.targetProjectId })).data.id
    const internals = await create("Grinder motor internals noisy")
    const gaskets = [await create("Gasket replaced on unit four"), await create("Gasket replaced on unit nine")]
    for (const issueId of gaskets) {
      await client.issues.updateIssue({ handler: departmentHandler, issueId, statusId: doneStatus })
    }
    for (let attempt = 0; attempt < 10; attempt++) {
      await indexDueIssues()
    }

    const { status, data } = await client.projects.listProjectKnowledgeSuggestions({ handler: projectHandler })
    assert.strictEqual(status, 200)
    // linked already: the organization's article isn't suggested; the department's (unlinked above) is
    const links = data.items.filter(({ kind }) => kind === "link").map(({ item }) => item?.id)
    assert.ok(links.includes(departmentArticleId))
    assert.ok(!links.includes(orgArticleId))
    const draft = data.items.find(({ kind }) => kind === "draft")
    assert.strictEqual(draft?.closedIssues, 2)
    // written from one of the group's issues
    assert.ok(gaskets.includes(draft.issueId ?? 0))
    assert.ok(internals)

    await loginAs(fixture.member.email)
    assert.strictEqual((await client.projects.listProjectKnowledgeSuggestions({ handler: projectHandler })).status, 403)
  })
})
