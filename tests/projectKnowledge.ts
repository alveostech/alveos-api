import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import { setTimeout as sleep } from "node:timers/promises"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { indexDueIssues } from "$utils/issueIndex/worker"
import { indexPendingItems } from "$utils/knowledgeIndex/worker"
import service from "$utils/service"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

// These tests expect EMBEDDING_PROVIDER=fake: its vectors match on shared words

type SpaceHandler = { targetOrganizationId: number } | { targetDepartmentId: number } | { targetProjectId: number }

void describe("project knowledge", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  // in the organization, in no department and no project
  let outsider: Awaited<ReturnType<typeof addOrganizationMember>>
  let organization: { targetOrganizationId: number }
  let departmentHandler: { targetDepartmentId: number }
  let projectHandler: { targetProjectId: number }
  let orgArticleId: number
  let projectArticleId: number

  const indexKnowledge = async(handler: SpaceHandler, itemId: number) => {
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

  const createIssue = async(title: string) => {
    const typeId = (await client.issueTypes.listIssueTypes({ handler: departmentHandler })).data.find(type => !type.hasRequester)?.id ?? 0
    return (await client.issues.createIssue({ handler: departmentHandler, title, typeId, priority: "MEDIUM", projectId: projectHandler.targetProjectId })).data.id
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    outsider = await addOrganizationMember(fixture.organizationId, "outsider")
    organization = { targetOrganizationId: fixture.organizationId }
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({ handler: organization, name: "Rollout desk", template: "SUPPORT" })
    departmentHandler = { targetDepartmentId: department.id }
    // the member is in the project, not in the department
    const { data: project } = await client.projects.createProject({
      handler: departmentHandler,
      name: "Grinder rollout",
      members: [{ userId: fixture.admin.id, role: "ADMIN" }, { userId: fixture.member.id, role: "MEMBER" }],
    })
    projectHandler = { targetProjectId: project.id }

    orgArticleId = (await client.knowledge.createKnowledgeArticle({ handler: organization, title: "Grinder calibration", content: "Calibrate the grinder burrs weekly." })).data.id
    await indexKnowledge(organization, orgArticleId)
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("project space: its members write it, org admins too; others in the organization neither read nor write it", async() => {
    await loginAs(fixture.member.email)
    const folder = await client.knowledge.createKnowledgeFolder({ handler: projectHandler, name: "Rollout" })
    assert.strictEqual(folder.status, 200)
    assert.strictEqual(folder.data.projectId, projectHandler.targetProjectId)
    assert.strictEqual(folder.data.departmentId, null)

    const article = await client.knowledge.createKnowledgeArticle({
      handler: projectHandler,
      folderId: folder.data.id,
      title: "Grinder rollout checklist",
      content: "Unpack the espresso grinder, level it, run the rollout checklist.",
    })
    assert.strictEqual(article.status, 200)
    assert.strictEqual(article.data.projectId, projectHandler.targetProjectId)
    projectArticleId = article.data.id
    await indexKnowledge(projectHandler, projectArticleId)

    await loginAs(fixture.admin.email)
    const listed = await client.knowledge.listKnowledgeItems({ handler: projectHandler, folderId: folder.data.id })
    assert.deepStrictEqual(listed.data.items.map(({ id }) => id), [projectArticleId])

    await loginAs(outsider.email)
    assert.strictEqual((await client.knowledge.listKnowledgeFolders({ handler: projectHandler })).status, 403)
    assert.strictEqual((await client.knowledge.createKnowledgeFolder({ handler: projectHandler, name: "Mine" })).status, 403)
    assert.strictEqual((await client.knowledge.getKnowledgeArticle({ handler: projectHandler, itemId: projectArticleId })).status, 403)
  })

  void it("project items stay out of the organization's space and of other people's searches", async() => {
    await loginAs(outsider.email)
    const orgItems = await client.knowledge.listKnowledgeItems({ handler: organization, nItems: 100 })
    assert.deepStrictEqual(orgItems.data.items.map(({ id }) => id), [orgArticleId])
    // through the organization's handler, a project item isn't in its space
    assert.strictEqual((await client.knowledge.getKnowledgeArticle({ handler: organization, itemId: projectArticleId })).status, 404)

    const keyword = await client.knowledge.searchKnowledge({ handler: organization, q: "grinder" })
    assert.deepStrictEqual(keyword.data.items.map(({ id }) => id), [orgArticleId])
    const semantic = await client.knowledge.semanticSearchKnowledge({ handler: organization, q: "grinder rollout checklist" })
    assert.ok(!semantic.data.items.some(({ id }) => id === projectArticleId))

    await loginAs(fixture.member.email)
    const mine = await client.knowledge.semanticSearchKnowledge({ handler: organization, q: "grinder rollout checklist" })
    const [top] = mine.data.items
    assert.ok(top)
    assert.strictEqual(top.id, projectArticleId)
    assert.strictEqual(top.projectId, projectHandler.targetProjectId)
  })

  void it("createIssueArticleDraft: a project member drafts in the project's space, not in a department they don't write", async() => {
    await loginAs(fixture.admin.email)
    const issueId = await createIssue("Grinder hopper jammed")
    const issueHandler = { targetIssueId: issueId }

    await loginAs(fixture.member.email)
    // DEPARTMENT is the default: the member doesn't write the department's space
    assert.strictEqual((await client.issues.createIssueArticleDraft({ handler: issueHandler, issueId })).status, 403)
    const drafted = await client.issues.createIssueArticleDraft({ handler: issueHandler, issueId, space: "PROJECT" })
    assert.strictEqual(drafted.status, 200)
    assert.strictEqual(drafted.data.created, true)
    assert.strictEqual(drafted.data.article.projectId, projectHandler.targetProjectId)
    assert.strictEqual(drafted.data.article.departmentId, null)
    assert.strictEqual(drafted.data.article.isDraft, true)

    // one per issue: the department admin gets the same one back, they read the project's space
    await loginAs(fixture.admin.email)
    const again = await client.issues.createIssueArticleDraft({ handler: issueHandler, issueId })
    assert.strictEqual(again.data.created, false)
    assert.strictEqual(again.data.article.id, drafted.data.article.id)

    // an issue in no project has no project space
    const typeId = (await client.issueTypes.listIssueTypes({ handler: departmentHandler })).data.find(type => !type.hasRequester)?.id ?? 0
    const loose = (await client.issues.createIssue({ handler: departmentHandler, title: "Loose issue", typeId, priority: "LOW" })).data.id
    assert.strictEqual((await client.issues.createIssueArticleDraft({ handler: { targetIssueId: loose }, issueId: loose, space: "PROJECT" })).status, 400)
  })

  void it("listProjectKnowledgeSuggestions: articles to write from closed issues no readable item covers; for those who write the space", async() => {
    await loginAs(fixture.admin.email)
    const doneStatus = (await client.issueStatuses.listIssueStatuses({ handler: departmentHandler })).data.find(status => status.kind === "DONE")?.id ?? 0
    const gaskets = [await createIssue("Gasket replaced on unit four"), await createIssue("Gasket replaced on unit nine")]
    for (const issueId of gaskets) {
      await client.issues.updateIssue({ handler: departmentHandler, issueId, statusId: doneStatus })
    }
    for (let attempt = 0; attempt < 10; attempt++) {
      await indexDueIssues()
    }

    await loginAs(fixture.member.email)
    const { status, data } = await client.projects.listProjectKnowledgeSuggestions({ handler: projectHandler })
    assert.strictEqual(status, 200)
    const draft = data.items.find(({ closedIssues }) => closedIssues === 2)
    // written from one of the group's issues
    assert.ok(draft && gaskets.includes(draft.issueId))

    await loginAs(outsider.email)
    assert.strictEqual((await client.projects.listProjectKnowledgeSuggestions({ handler: projectHandler })).status, 403)
  })

  void it("archived: the project's knowledge is read-only for everyone, still readable", async() => {
    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.projects.updateProject({ handler: projectHandler, status: "ARCHIVED" })).status, 200)

    // not even an org admin writes it
    assert.strictEqual((await client.knowledge.createKnowledgeFolder({ handler: projectHandler, name: "Late" })).status, 403)
    await loginAs(fixture.member.email)
    assert.strictEqual((await client.knowledge.createKnowledgeFolder({ handler: projectHandler, name: "Late" })).status, 403)
    assert.strictEqual((await client.knowledge.getKnowledgeArticle({ handler: projectHandler, itemId: projectArticleId })).status, 200)
    assert.strictEqual((await client.projects.listProjectKnowledgeSuggestions({ handler: projectHandler })).status, 403)

    await loginAs(fixture.admin.email)
    await client.projects.updateProject({ handler: projectHandler, status: "ACTIVE" })
    assert.strictEqual((await client.knowledge.createKnowledgeFolder({ handler: projectHandler, name: "Back" })).status, 200)
  })

  void it("deleteProject: its knowledge goes with it", async() => {
    await loginAs(fixture.admin.email)
    const { data: project } = await client.projects.createProject({ handler: departmentHandler, name: "Short-lived", members: [{ userId: fixture.admin.id, role: "ADMIN" }] })
    const handler = { targetProjectId: project.id }
    await client.knowledge.createKnowledgeFolder({ handler, name: "Notes" })
    await client.knowledge.createKnowledgeArticle({ handler, title: "Temporary note", content: "Gone soon." })

    await client.projects.updateProject({ handler: { targetProjectId: project.id }, status: "ARCHIVED" })
    assert.strictEqual((await client.projects.deleteProject({ handler: organization, projectId: project.id })).status, 200)
    assert.strictEqual(await service("knowledgeItems").count({ where: { projectId: project.id } }), 0)
    assert.strictEqual(await service("knowledgeFolders").count({ where: { projectId: project.id } }), 0)
  })
})
