import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { proposeAction } from "$domains/assistant/actions"
import { startAsk } from "$domains/assistant/askAssistant"
import { conversationMemory, finishExchange, startExchange } from "$domains/assistant/conversations"
import { ASSISTANT_ACTION_TYPE } from "$types/assistant"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { createOrganizationFixture, loginAs } from "./_fixtures"

// The model isn't called: questions are saved and answered through the domain functions, as the ask routes do
void describe("assistant conversations", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetOrganizationId: number }
  let departmentId: number
  let typeId: number

  const member = () => ({ userId: fixture.member.id, organizationId: fixture.organizationId })

  /** A file uploaded by the member, ready to go with a question. */
  const uploadFile = async(fileName: string, content = "Call notes: the grinder is noisy") => {
    await loginAs(fixture.member.email)
    const { data } = await client.assistant.createAssistantFile({ handler, fileName, mimeType: "text/plain", size: Buffer.byteLength(content) })
    await fetch(data.uploadUrl, { method: "PUT", headers: { "Content-Type": "text/plain" }, body: content })
    assert.strictEqual((await client.assistant.confirmAssistantFileUpload({ handler, fileId: data.file.id })).status, 200)
    return data.file
  }

  /** A question saved and answered, in a new conversation unless one is given. */
  const asked = async(question: string, { conversationId = null, fileIds = [] }: { conversationId?: number | null, fileIds?: number[] } = {}) => {
    const started = await startExchange(member(), { conversationId, question, fileIds })
    assert.ok(started.data, started.error?.message)
    await finishExchange(started.data.exchange.id, { answer: `About: ${question}`, links: [], sources: [] })
    return started.data
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    handler = { targetOrganizationId: fixture.organizationId }
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({ handler, name: "History desk", template: "SUPPORT" })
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

  void it("saves a question from the Alvy page, not a quick one", async() => {
    const user = await service("users").getOrFail(fixture.member.id)
    const before = await service("assistantConversations").count({ where: member() })

    const quick = await startAsk({ user, organizationId: fixture.organizationId, question: "What needs attention?" })
    assert.strictEqual(quick.data?.saved, null)
    assert.strictEqual(await service("assistantConversations").count({ where: member() }), before)

    const saved = await startAsk({ user, organizationId: fixture.organizationId, question: "  Summarise   my week  ", save: true })
    assert.ok(saved.data?.saved)
    assert.strictEqual(saved.data.saved.conversation.title, "Summarise my week")

    const missing = await startAsk({ user, organizationId: fixture.organizationId, question: "Go on", conversationId: 999_999_999 })
    assert.strictEqual(missing.error?.status, 404)
  })

  void it("remembers its answers and files for the next question", async() => {
    const file = await uploadFile("call.txt")
    const first = await asked("Read this call", { fileIds: [file.id] })
    await asked("And what about the gasket?", { conversationId: first.conversation.id })

    const memory = await conversationMemory(first.conversation.id)
    assert.deepStrictEqual(memory.history.map(({ question }) => question), ["Read this call", "And what about the gasket?"])
    assert.deepStrictEqual(memory.fileIds, [file.id])

    // a file goes with one question only
    const again = await startExchange(member(), { conversationId: null, question: "Again", fileIds: [file.id] })
    assert.strictEqual(again.error?.status, 409)
  })

  void it("lists the member's conversations, the latest first, searchable by title or file", async() => {
    const file = await uploadFile("hotel-lago.txt")
    const older = await asked("Weekly support summary")
    const newer = await asked("Open the tickets from this call", { fileIds: [file.id] })

    await loginAs(fixture.member.email)
    const { data: all } = await client.assistant.listAssistantConversations({ handler })
    const ids = all.map(({ id }) => id)
    assert.ok(ids.indexOf(newer.conversation.id) < ids.indexOf(older.conversation.id))

    const { data: byFile } = await client.assistant.listAssistantConversations({ handler, search: "LAGO" })
    assert.deepStrictEqual(byFile.map(({ id }) => id), [newer.conversation.id])
    assert.deepStrictEqual(byFile[0]?.fileNames, ["hotel-lago.txt"])

    await loginAs(fixture.admin.email)
    const { data: admins } = await client.assistant.listAssistantConversations({ handler })
    assert.ok(!admins.some(({ id }) => id === newer.conversation.id))
    const { status } = await client.assistant.getAssistantConversation({ handler, conversationId: newer.conversation.id })
    assert.strictEqual(status, 404)
  })

  void it("shows what was proposed on issues in it, created or changed, however it stands, with where it comes from", async() => {
    const file = await uploadFile("bar-centrale.txt")
    const { conversation, exchange } = await asked("Open the tickets Support needs", { fileIds: [file.id] })
    const ctx = { user: await service("users").getOrFail(fixture.member.id), organizationId: fixture.organizationId, exchangeId: exchange.id }
    const propose = async(title: string) => {
      const proposed = await proposeAction(ctx, ASSISTANT_ACTION_TYPE.CREATE_ISSUE, { departmentId, typeId, title, description: "", priority: "HIGH" }, { fileId: file.id, at: 98, quote: "loud noise" })
      assert.ok(proposed.data, proposed.error?.message)
      return proposed.data
    }
    const created = await propose("Grinder makes a loud noise")
    const toConfirm = await propose("Gasket delivery date")

    await loginAs(fixture.member.email)
    const confirmed = await client.assistant.confirmAssistantAction({ handler, actionId: created.id })
    assert.strictEqual(confirmed.data.outcome?.kind, "issue")
    const createdKey = confirmed.data.outcome.key
    const update = await proposeAction(ctx, ASSISTANT_ACTION_TYPE.UPDATE_ISSUE, { key: createdKey, priority: "LOW" })
    assert.ok(update.data, update.error?.message)

    const { data } = await client.assistant.getAssistantConversation({ handler, conversationId: conversation.id })
    assert.strictEqual(data.exchanges[0]?.answer, "About: Open the tickets Support needs")
    assert.deepStrictEqual(data.exchanges[0].files.map(({ fileName }) => fileName), ["bar-centrale.txt"])
    const [done, proposed, change] = data.tickets
    assert.strictEqual(done?.status, "DONE")
    assert.strictEqual(done.kind, "create")
    assert.ok(done.key && done.issueId)
    assert.strictEqual(done.department, "History desk")
    assert.deepStrictEqual(done.evidence, { fileId: file.id, fileName: "bar-centrale.txt", mimeType: "text/plain", at: 98, quote: "loud noise" })
    assert.strictEqual(proposed?.status, "PROPOSED")
    assert.strictEqual(proposed.actionId, toConfirm.id)
    assert.strictEqual(proposed.key, null)
    assert.strictEqual(change?.kind, "update")
    assert.strictEqual(change.status, "PROPOSED")
    assert.strictEqual(change.key, createdKey)
    assert.strictEqual(change.issueId, done.issueId)
    assert.deepStrictEqual(change.changes, [{ field: "priority", from: "HIGH", to: "LOW" }])

    const { data: listed } = await client.assistant.listAssistantConversations({ handler, search: "Open the tickets Support" })
    assert.strictEqual(listed[0]?.ticketCount, 3)
    assert.strictEqual(listed[0].toConfirmCount, 2)
  })

  void it("is renamed and deleted by its owner, dismissing what's still proposed", async() => {
    const file = await uploadFile("supplier.txt")
    const { conversation, exchange } = await asked("Read the supplier's email", { fileIds: [file.id] })
    const ctx = { user: await service("users").getOrFail(fixture.member.id), organizationId: fixture.organizationId, exchangeId: exchange.id }
    const proposed = await proposeAction(ctx, ASSISTANT_ACTION_TYPE.CREATE_ISSUE, { departmentId, typeId, title: "Gasket delayed", description: "", priority: "MEDIUM" })
    assert.ok(proposed.data)

    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.assistant.renameAssistantConversation({ handler, conversationId: conversation.id, title: "Mine" })).status, 404)
    assert.strictEqual((await client.assistant.deleteAssistantConversation({ handler, conversationId: conversation.id })).status, 404)

    await loginAs(fixture.member.email)
    const renamed = await client.assistant.renameAssistantConversation({ handler, conversationId: conversation.id, title: "  Gasket supplier  " })
    assert.strictEqual(renamed.data.title, "Gasket supplier")

    assert.strictEqual((await client.assistant.deleteAssistantConversation({ handler, conversationId: conversation.id })).status, 200)
    assert.strictEqual((await client.assistant.getAssistantConversation({ handler, conversationId: conversation.id })).status, 404)
    assert.ok(!await service("assistantFiles").get(file.id))
    assert.strictEqual((await service("assistantActions").getOrFail(proposed.data.id)).status, "DISMISSED")
  })
})
