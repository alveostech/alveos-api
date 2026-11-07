import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { assistantContext } from "$domains/assistant/askAssistant"
import { assistantTools } from "$domains/assistant/tools"
import { addSource, createFound } from "$domains/assistant/tools/found"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { createOrganizationFixture, loginAs } from "./_fixtures"

// The model isn't called: the tools are run as it would run them, as the member
void describe("assistant context tools", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let deskId: number
  let labId: number
  let mine: { id: number, key: string }
  let hidden: { id: number, key: string }
  let projectId: number

  const tools = async(found = createFound()) => {
    const user = await service("users").getOrFail(fixture.member.id)
    return { found, list: await assistantTools({ user, organizationId: fixture.organizationId, onAction: () => {}, found }) }
  }

  /** Runs a tool as the model does: its JSON output, or its error text. */
  const run = async(name: string, input: unknown, found = createFound()) => {
    const { list } = await tools(found)
    const tool = list.find(({ definition }) => definition.name === name)
    assert.ok(tool, `tool ${name}`)
    const { content, isError } = await tool.run(input)
    return isError ? { error: content } : { data: JSON.parse(content) as unknown }
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    const handler = { targetOrganizationId: fixture.organizationId }
    await loginAs(fixture.admin.email)
    const { data: desk } = await client.departments.createDepartment({ handler, name: "Context desk", template: "SUPPORT" })
    const { data: lab } = await client.departments.createDepartment({ handler, name: "Context lab", template: "SUPPORT" })
    deskId = desk.id
    labId = lab.id
    await client.organizations.setOrganizationUserDepartments({ handler, userId: fixture.member.id, departments: [{ departmentId: desk.id, role: "MEMBER" }] })
    const typeOf = async(departmentId: number) =>
      (await client.issueTypes.listIssueTypes({ handler: { targetDepartmentId: departmentId } })).data.find(type => !type.hasRequester)?.id ?? 0

    const { data: assigned } = await client.issues.createIssue({
      handler: { targetDepartmentId: desk.id },
      title: "Grinder jams at startup",
      typeId: await typeOf(desk.id),
      priority: "HIGH",
      assigneeId: fixture.member.id,
    })
    mine = { id: assigned.id, key: assigned.key }
    await service("issues").update(assigned.id, { due: "2020-01-01" })
    await client.issues.createIssue({ handler: { targetDepartmentId: desk.id }, title: "Fridge light flickers", typeId: await typeOf(desk.id), priority: "LOW" })
    const { data: lab1 } = await client.issues.createIssue({ handler: { targetDepartmentId: lab.id }, title: "Lab grinder", typeId: await typeOf(lab.id), priority: "LOW" })
    hidden = { id: lab1.id, key: lab1.key }

    const { data: project } = await client.projects.createProject({
      handler: { targetDepartmentId: desk.id },
      name: "Context rollout",
      members: [{ userId: fixture.admin.id, role: "ADMIN" }, { userId: fixture.member.id, role: "MEMBER" }],
    })
    projectId = project.id
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("puts only a one-line summary of the person's work in the prompt, no issue lists", async() => {
    const user = await service("users").getOrFail(fixture.member.id)
    const context = await assistantContext({ user, organizationId: fixture.organizationId, question: "What should I do today?" })
    assert.ok(context.data, context.error?.message)
    const { prompt } = context.data.request
    assert.ok(prompt.includes("Summary: 1 open issues assigned to them (1 overdue); 2 issues opened in their departments in the last 7 days."))
    assert.ok(!prompt.includes("Grinder jams at startup"))
  })

  void it("finds the person's issues by assignee, key, words or overdue, never another department's, and links them", async() => {
    const found = createFound()
    const keysOf = (result: { data?: unknown }) => (result.data as { issues: { key: string }[] }).issues.map(({ key }) => key)

    assert.deepStrictEqual(keysOf(await run("search_issues", { assignee: "me", open: true }, found)), [mine.key])
    assert.deepStrictEqual(keysOf(await run("search_issues", { text: mine.key.toLowerCase() })), [mine.key])
    assert.deepStrictEqual(keysOf(await run("search_issues", { text: "grinder" })), [mine.key])
    assert.deepStrictEqual(keysOf(await run("search_issues", { overdue: true })), [mine.key])
    assert.deepStrictEqual(keysOf(await run("search_issues", { text: hidden.key })), [])
    assert.deepStrictEqual(keysOf(await run("search_issues", { departmentId: labId })), [])
    assert.strictEqual(keysOf(await run("search_issues", { departmentId: deskId, limit: 1 })).length, 1)
    // the answer links what was shown
    assert.deepStrictEqual([...found.links.values()], [{ key: mine.key, issueId: mine.id }])
  })

  void it("lists recurring problems and projects only from what the person is in", async() => {
    assert.ok(Array.isArray((await run("list_recurring_problems", {})).data))
    assert.ok((await run("list_recurring_problems", { departmentId: labId })).error)

    const projects = (await run("list_projects", { name: "rollout" })).data as { projectId: number, name: string }[]
    assert.deepStrictEqual(projects.map(({ name }) => name), ["Context rollout"])
    assert.strictEqual(((await run("get_project", { projectId })).data as { name: string }).name, "Context rollout")
    assert.ok((await run("get_project", { projectId: 0 })).error)
  })

  void it("numbers each knowledge item once, as the answer cites it", () => {
    const found = createFound()
    const item = { id: 7, type: "ARTICLE" as const, title: "Descaling", departmentId: null, folderId: null, url: null }
    assert.strictEqual(addSource(found, { ...item, snippets: [{ headingPath: null, text: "Step one" }] }), 1)
    assert.strictEqual(addSource(found, { ...item, id: 8, snippets: [] }), 2)
    assert.strictEqual(addSource(found, { ...item, snippets: [{ headingPath: null, text: "Step two" }] }), 1)
    assert.deepStrictEqual(found.sources[0]?.snippets.map(({ text }) => text), ["Step one", "Step two"])
  })
})
