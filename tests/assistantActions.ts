import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { proposeAction } from "$domains/assistant/actions"
import { ASSISTANT_ACTION_TYPE } from "$types/assistant"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { createOrganizationFixture, loginAs } from "./_fixtures"

// Alvy proposes actions while answering; here they're proposed directly, so the tests don't depend on the model
void describe("assistant actions", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetOrganizationId: number }
  let departmentId: number
  let typeId: number

  const as = async(userId: number) => ({ user: await service("users").getOrFail(userId), organizationId: fixture.organizationId })

  const proposeIssue = async(userId: number, title: string) => {
    const proposed = await proposeAction(await as(userId), ASSISTANT_ACTION_TYPE.CREATE_ISSUE, {
      departmentId,
      typeId,
      title,
      description: "From a shared file",
      priority: "HIGH",
    })
    assert.ok(proposed.data, proposed.error?.message)
    return proposed.data
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    handler = { targetOrganizationId: fixture.organizationId }
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({ handler, name: "Alvy desk", template: "SUPPORT" })
    departmentId = department.id
    await client.organizations.setOrganizationUserDepartments({
      handler,
      userId: fixture.member.id,
      departments: [{ departmentId, role: "MEMBER" }],
    })
    const { data: types } = await client.issueTypes.listIssueTypes({ handler: { targetDepartmentId: departmentId } })
    typeId = types.find(type => !type.hasRequester && !type.archived && type.fields.every(field => !field.required))?.id ?? 0
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("does a confirmed action once, as the person who confirms it", async() => {
    const action = await proposeIssue(fixture.member.id, "Refund for order 1234")
    assert.strictEqual(action.status, "PROPOSED")
    assert.strictEqual(action.preview.department, "Alvy desk")

    await loginAs(fixture.member.email)
    const confirmed = await client.assistant.confirmAssistantAction({ handler, actionId: action.id })
    assert.strictEqual(confirmed.status, 200)
    assert.strictEqual(confirmed.data.status, "DONE")
    assert.strictEqual(confirmed.data.outcome?.kind, "issue")

    const again = await client.assistant.confirmAssistantAction({ handler, actionId: action.id })
    assert.strictEqual(again.status, 409)
  })

  void it("marks what Alvy did on an issue, apart from what the person did by hand", async() => {
    const action = await proposeIssue(fixture.member.id, "Where it came from")
    await loginAs(fixture.member.email)
    const confirmed = await client.assistant.confirmAssistantAction({ handler, actionId: action.id })
    assert.ok(confirmed.data.outcome?.kind === "issue")
    const { issueId, key } = confirmed.data.outcome
    const issueHandler = { targetDepartmentId: departmentId }

    await client.issues.updateIssue({ handler: issueHandler, issueId, priority: "LOW" })
    const message = await client.issues.postIssueMessage({ handler: issueHandler, issueId, body: "By hand", internal: true })
    assert.strictEqual(message.data.origin, "UI")

    const proposed = await proposeAction(await as(fixture.member.id), ASSISTANT_ACTION_TYPE.UPDATE_ISSUE, { key, priority: "URGENT" })
    assert.ok(proposed.data, proposed.error?.message)
    await client.assistant.confirmAssistantAction({ handler, actionId: proposed.data.id })

    const { data: issue } = await client.issues.getIssue({ handler: issueHandler, issueId })
    assert.deepStrictEqual(
      issue.events.map(({ kind, origin }) => [kind, origin]),
      [["CREATED", "ALVY"], ["PRIORITY_CHANGED", "UI"], ["PRIORITY_CHANGED", "ALVY"]],
    )
    assert.deepStrictEqual(issue.messages.map(({ origin }) => origin), ["UI"])
  })

  void it("never does a dismissed action", async() => {
    const action = await proposeIssue(fixture.member.id, "Printer on fire")

    await loginAs(fixture.member.email)
    const dismissed = await client.assistant.dismissAssistantAction({ handler, actionId: action.id })
    assert.strictEqual(dismissed.data.status, "DISMISSED")
    const confirm = await client.assistant.confirmAssistantAction({ handler, actionId: action.id })
    assert.strictEqual(confirm.status, 409)
  })

  void it("can only be confirmed by the person it was proposed to", async() => {
    const action = await proposeIssue(fixture.member.id, "Someone else's")

    await loginAs(fixture.admin.email)
    const confirm = await client.assistant.confirmAssistantAction({ handler, actionId: action.id })
    assert.strictEqual(confirm.status, 404)
  })

  void it("checks permissions again when confirmed", async() => {
    const action = await proposeIssue(fixture.member.id, "Proposed while in the department")
    await loginAs(fixture.admin.email)
    await client.organizations.setOrganizationUserDepartments({ handler, userId: fixture.member.id, departments: [] })

    await loginAs(fixture.member.email)
    const confirmed = await client.assistant.confirmAssistantAction({ handler, actionId: action.id })
    assert.strictEqual(confirmed.data.status, "FAILED")
    assert.ok(confirmed.data.error)

    await loginAs(fixture.admin.email)
    await client.organizations.setOrganizationUserDepartments({ handler, userId: fixture.member.id, departments: [{ departmentId, role: "MEMBER" }] })
  })

  void describe("in a project", () => {
    let projectId: number
    let otherProjectId: number

    before(async() => {
      await loginAs(fixture.admin.email)
      const department = { targetDepartmentId: departmentId }
      const { data: project } = await client.projects.createProject({ handler: department, name: "Alvy launch", members: [{ userId: fixture.member.id, role: "MEMBER" }] })
      projectId = project.id
      const { data: other } = await client.projects.createProject({ handler: department, name: "Not the member's", members: [] })
      otherProjectId = other.id
    })

    void it("creates the issue in the project it was proposed for", async() => {
      const proposed = await proposeAction(await as(fixture.member.id), ASSISTANT_ACTION_TYPE.CREATE_ISSUE, {
        departmentId, typeId, title: "Launch checklist", description: "", priority: "MEDIUM", projectId,
      })
      assert.ok(proposed.data, proposed.error?.message)
      assert.strictEqual(proposed.data.preview.project, "Alvy launch")
      assert.strictEqual(proposed.data.issue?.projectId, projectId)

      await loginAs(fixture.member.email)
      const confirmed = await client.assistant.confirmAssistantAction({ handler, actionId: proposed.data.id })
      assert.ok(confirmed.data.outcome?.kind === "issue")
      const issue = await service("issues").getOrFail(confirmed.data.outcome.issueId)
      assert.strictEqual(issue.projectId, projectId)
    })

    void it("isn't proposed for a project the person isn't in", async() => {
      const proposed = await proposeAction(await as(fixture.member.id), ASSISTANT_ACTION_TYPE.CREATE_ISSUE, {
        departmentId, typeId, title: "Someone else's project", description: "", priority: "MEDIUM", projectId: otherProjectId,
      })
      assert.strictEqual(proposed.error?.status, 400)
    })
  })

  void describe("confirmed with the person's edits", () => {
    const edited = (changes: Record<string, unknown> = {}) => ({
      departmentId, typeId, title: "Edited title", description: "Edited", priority: "LOW" as const,
      assigneeId: null, requesterName: null, projectId: null, ...changes,
    })

    void it("creates the issue as edited", async() => {
      const action = await proposeIssue(fixture.member.id, "As proposed")
      assert.strictEqual(action.issue?.title, "As proposed")

      await loginAs(fixture.member.email)
      const confirmed = await client.assistant.confirmAssistantAction({ handler, actionId: action.id, issue: edited({ labels: ["edited"] }) })
      assert.strictEqual(confirmed.status, 200)
      assert.strictEqual(confirmed.data.status, "DONE")
      assert.strictEqual(confirmed.data.preview.title, "Edited title")
      assert.ok(confirmed.data.outcome?.kind === "issue")
      const issue = await service("issues").getOrFail(confirmed.data.outcome.issueId)
      assert.strictEqual(issue.title, "Edited title")
      assert.strictEqual(issue.priority, "LOW")
      assert.deepStrictEqual(issue.labels, ["edited"])
    })

    void it("refuses an edit into a department the person isn't in, and keeps it proposed", async() => {
      const action = await proposeIssue(fixture.member.id, "Moved away")
      await loginAs(fixture.admin.email)
      const { data: elsewhere } = await client.departments.createDepartment({ handler, name: "Not the member's desk", template: "SUPPORT" })
      const { data: types } = await client.issueTypes.listIssueTypes({ handler: { targetDepartmentId: elsewhere.id } })
      const elsewhereTypeId = types.find(type => !type.archived)?.id ?? 0

      await loginAs(fixture.member.email)
      const refused = await client.assistant.confirmAssistantAction({ handler, actionId: action.id, issue: edited({ departmentId: elsewhere.id, typeId: elsewhereTypeId }) })
      assert.strictEqual(refused.status, 403)
      const confirmed = await client.assistant.confirmAssistantAction({ handler, actionId: action.id })
      assert.strictEqual(confirmed.data.status, "DONE")
    })
  })

  void it("isn't proposed to someone who couldn't confirm it", async() => {
    const proposed = await proposeAction(await as(fixture.member.id), ASSISTANT_ACTION_TYPE.CREATE_ARTICLE_DRAFT, {
      departmentId: null,
      title: "Refunds",
      content: "# How to refund",
    })
    assert.strictEqual(proposed.error?.status, 403)
  })

  void it("doesn't overwrite an article edited after it was proposed", async() => {
    await loginAs(fixture.admin.email)
    const { data: article } = await client.knowledge.createKnowledgeArticle({ handler, title: "Refunds", content: "# Old way" })
    const proposed = await proposeAction(await as(fixture.admin.id), ASSISTANT_ACTION_TYPE.UPDATE_ARTICLE, {
      itemId: article.id,
      title: "Refunds",
      content: "# New way",
    })
    assert.ok(proposed.data, proposed.error?.message)
    assert.strictEqual(proposed.data.preview.before?.content, "# Old way")

    await client.knowledge.updateKnowledgeArticle({ handler, itemId: article.id, title: "Refunds", content: "# Edited meanwhile" })
    const confirmed = await client.assistant.confirmAssistantAction({ handler, actionId: proposed.data.id })
    assert.strictEqual(confirmed.data.status, "FAILED")
  })
})
