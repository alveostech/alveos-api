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
