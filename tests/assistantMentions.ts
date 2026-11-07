import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { createOrganizationFixture, loginAs } from "./_fixtures"

void describe("assistant mentions", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetOrganizationId: number }
  let issueKey: string
  let hiddenIssueKey: string
  let hiddenDepartmentId: number

  const search = async(q?: string) => {
    const { status, data } = await client.assistant.searchAssistantMentions({ handler, q })
    assert.strictEqual(status, 200)
    return data
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    handler = { targetOrganizationId: fixture.organizationId }
    await loginAs(fixture.admin.email)

    const { data: desk } = await client.departments.createDepartment({ handler, name: "Mentions desk", template: "SUPPORT" })
    const { data: lab } = await client.departments.createDepartment({ handler, name: "Hidden lab", template: "SUPPORT" })
    hiddenDepartmentId = lab.id
    await client.organizations.setOrganizationUserDepartments({ handler, userId: fixture.member.id, departments: [{ departmentId: desk.id, role: "MEMBER" }] })

    const typeOf = async(departmentId: number) =>
      (await client.issueTypes.listIssueTypes({ handler: { targetDepartmentId: departmentId } })).data.find(type => !type.hasRequester)?.id ?? 0
    const { data: issue } = await client.issues.createIssue({
      handler: { targetDepartmentId: desk.id },
      title: "Grinder makes a loud noise",
      typeId: await typeOf(desk.id),
      priority: "MEDIUM",
      assigneeId: fixture.member.id,
    })
    issueKey = issue.key
    const { data: hidden } = await client.issues.createIssue({ handler: { targetDepartmentId: lab.id }, title: "Lab grinder", typeId: await typeOf(lab.id), priority: "LOW" })
    hiddenIssueKey = hidden.key

    await client.projects.createProject({
      handler: { targetDepartmentId: desk.id },
      name: "X200 rollout",
      members: [{ userId: fixture.admin.id, role: "ADMIN" }, { userId: fixture.member.id, role: "MEMBER" }],
    })
    await client.knowledge.createKnowledgeArticle({ handler, title: "Descaling guide", content: "# Steps" })
    await client.knowledge.createKnowledgeArticle({ handler: { targetDepartmentId: lab.id }, title: "Descaling secrets of the lab", content: "# Hidden" })
    await loginAs(fixture.member.email)
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("offers, before anything is typed, my open issues, my departments and my projects", async() => {
    const mentions = await search()
    assert.deepStrictEqual(mentions.map(({ kind, label, ref }) => [kind, label, ref]), [
      ["issue", `${issueKey} Grinder makes a loud noise`, issueKey],
      ["department", "Mentions desk", "Mentions desk"],
      ["project", "X200 rollout", "X200 rollout"],
    ])
  })

  void it("finds issues by key or title, and knowledge by title, only what I can see", async() => {
    assert.deepStrictEqual((await search(issueKey.toLowerCase())).map(({ ref }) => ref), [issueKey])
    // a key being typed, and a title
    assert.ok((await search(`${issueKey.split("-")[0]}-`)).some(({ ref }) => ref === issueKey))
    assert.deepStrictEqual((await search("grinder")).map(({ ref }) => ref), [issueKey])
    // the lab's issue and article stay out of reach
    assert.deepStrictEqual(await search(hiddenIssueKey), [])
    assert.deepStrictEqual((await search("descaling")).map(({ kind, ref }) => [kind, ref]), [["knowledge", "Descaling guide"]])
  })

  void it("takes the composer's department only when it's one of mine", async() => {
    // refused before the model is asked
    const { status } = await client.assistant.askAssistant({ handler, question: "Anything new?", departmentId: hiddenDepartmentId })
    assert.strictEqual(status, 400)
  })
})
