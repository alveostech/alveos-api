import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import { setTimeout as sleep } from "node:timers/promises"
import { and, eq } from "drizzle-orm"
import client from "$sdk/client"
import { ASSISTANT_SYSTEM_PROMPT } from "$domains/assistant/askAssistant"
import { ORGANIZATION_SYSTEM_PROMPT } from "$domains/creationDrafts/prompts"
import { REPLY_DRAFT_SYSTEM_PROMPT } from "$domains/issues/draftIssueReply"
import { aiUsageTable } from "$schemas"
import { AI_PROMPT_KEY } from "$types/aiPrompts"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { ACCOUNT_ROLE } from "$types/users"
import { drizzle, postgresInstance } from "$utils/drizzle/instance"
import { clearPromptCache, promptFor } from "$utils/prompts"
import service from "$utils/service"
import { createAccount, createOrganizationFixture, loginAs, logout } from "./_fixtures"

void describe("AI prompts", () => {
  let staff: Awaited<ReturnType<typeof createAccount>>
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let other: Awaited<ReturnType<typeof createOrganizationFixture>>
  let issueId: number
  let otherIssueId: number

  /** An open issue in a new department of `organization`, created by its admin. */
  const issueIn = async(organization: typeof fixture, title: string) => {
    await loginAs(organization.admin.email)
    const handler = { targetOrganizationId: organization.organizationId }
    const { data: department } = await client.departments.createDepartment({ handler, name: `Prompts ${title}`, template: "SUPPORT" })
    const departmentHandler = { targetDepartmentId: department.id }
    const typeId = (await client.issueTypes.listIssueTypes({ handler: departmentHandler })).data.find(type => !type.hasRequester)?.id ?? 0
    const { data: issue } = await client.issues.createIssue({ handler: departmentHandler, title, typeId, priority: "MEDIUM", description: "The printer jams on page 2." })
    return issue.id
  }

  /** A saved draft of the fixture organization's own `promptKey`; with `null`, of the global one. */
  const saveDraft = async(promptKey: AI_PROMPT_KEY, content: string, organizationId: number | null = fixture.organizationId) => {
    const { status, data } = await client.staff.saveAiPromptDraft({ promptKey, organizationId: organizationId ?? undefined, content })
    assert.strictEqual(status, 200)
    return data
  }

  before(async() => {
    staff = await createAccount("prompts-staff")
    await service("users").update(staff.id, { role: ACCOUNT_ROLE.STAFF })
    fixture = await createOrganizationFixture()
    other = await createOrganizationFixture()
    issueId = await issueIn(fixture, "Jammed printer")
    otherIssueId = await issueIn(other, "Other printer")
  })

  after(async() => {
    await fixture.cleanup()
    await other.cleanup()
    await postgresInstance.end()
  })

  void it("staff only", async() => {
    logout()
    assert.strictEqual((await client.staff.listAiPrompts({})).status, 401)
    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.staff.listAiPrompts({})).status, 403)
    assert.strictEqual((await client.staff.saveAiPromptDraft({ promptKey: "REPLY_DRAFT", content: "x" })).status, 403)
  })

  void it("listAiPrompts: all ten, with the code's default and where each comes from", async() => {
    await loginAs(staff.email)
    const { status, data } = await client.staff.listAiPrompts({ organizationId: fixture.organizationId })
    assert.strictEqual(status, 200)
    assert.strictEqual(data.items.length, Object.values(AI_PROMPT_KEY).length)
    const reply = data.items.find(item => item.promptKey === "REPLY_DRAFT")
    assert.strictEqual(reply?.defaultContent, REPLY_DRAFT_SYSTEM_PROMPT)
    assert.strictEqual(reply.source, "DEFAULT")
    assert.deepStrictEqual(data.items.find(item => item.promptKey === "CREATION_SUMMARY")?.placeholders, ["subject", "parts", "language", "titleHint"])
  })

  void it("saveAiPromptDraft: warnings for what the code relies on, but the draft is saved", async() => {
    await loginAs(staff.email)
    const creation = await saveDraft(AI_PROMPT_KEY.ORGANIZATION_CREATION, ORGANIZATION_SYSTEM_PROMPT.replaceAll("{{language}}", "English").concat(" {{tone}}"))
    assert.deepStrictEqual(creation.warnings, [
      { code: "MISSING_PLACEHOLDER", value: "language" },
      { code: "UNKNOWN_PLACEHOLDER", value: "tone" },
    ])

    const assistant = await saveDraft(AI_PROMPT_KEY.ASSISTANT, "You are Alvy. Use search_knowledge and get_weather.")
    const codes = assistant.warnings.map(warning => `${warning.code}:${warning.value ?? ""}`)
    assert.ok(codes.includes("UNKNOWN_TOOL:get_weather"))
    assert.ok(codes.includes("MISSING_TOOL:search_issues"))
    assert.ok(!codes.includes("MISSING_TOOL:search_knowledge"))
    assert.ok(codes.includes("MISSING_CITATIONS:"))
    assert.ok(codes.includes("MISSING_ISSUE_KEYS:"))

    assert.deepStrictEqual((await saveDraft(AI_PROMPT_KEY.ASSISTANT, ASSISTANT_SYSTEM_PROMPT)).warnings, [])
    assert.strictEqual(assistant.version.active, false)
  })

  void it("a version can't be activated before it's previewed", async() => {
    await loginAs(staff.email)
    const { version } = await saveDraft(AI_PROMPT_KEY.REPLY_DRAFT, "Never previewed.")
    assert.strictEqual((await client.staff.activateAiPromptVersion({ versionId: version.id })).status, 409)
  })

  void it("an organization's version is previewed on its own data only", async() => {
    await loginAs(staff.email)
    const { version } = await saveDraft(AI_PROMPT_KEY.REPLY_DRAFT, "Reply in one line.")
    const { status } = await client.staff.previewAiPrompt({ versionId: version.id, target: { issueId: otherIssueId } })
    assert.strictEqual(status, 400)
    assert.strictEqual((await client.staff.previewAiPrompt({ versionId: version.id, target: {} })).status, 400)
  })

  void it("previewAiPrompt runs the draft on real data, saves nothing and meters the staff", async() => {
    await loginAs(staff.email)
    const { version } = await saveDraft(AI_PROMPT_KEY.REPLY_DRAFT, "Whatever the issue, answer only with the single word PINEAPPLE, in capitals.")
    const { status, data } = await client.staff.previewAiPrompt({ versionId: version.id, target: { issueId } })
    assert.strictEqual(status, 200, JSON.stringify(data))
    assert.strictEqual(data.draft.format, "markdown")
    assert.match(data.draft.text, /PINEAPPLE/)
    assert.strictEqual(data.current, null)

    // nothing posted on the issue
    await loginAs(fixture.admin.email)
    const { data: issue } = await client.issues.getIssue({ handler: { targetIssueId: issueId }, issueId })
    assert.ok(!JSON.stringify(issue).includes("PINEAPPLE"))

    // metering isn't awaited: give it a moment
    await sleep(500)
    const usage = await drizzle.select().from(aiUsageTable).where(and(eq(aiUsageTable.organizationId, fixture.organizationId), eq(aiUsageTable.userId, staff.id)))
    assert.ok(usage.length >= 1)
    assert.ok(usage.every(row => row.operation === AI_USAGE_OPERATION.PROMPT_PREVIEW))

    // previewed: it can go live, for this organization only
    await loginAs(staff.email)
    assert.strictEqual((await client.staff.activateAiPromptVersion({ versionId: version.id })).status, 200)
    clearPromptCache()
    assert.match(await promptFor(AI_PROMPT_KEY.REPLY_DRAFT, fixture.organizationId, "default"), /PINEAPPLE/)
    assert.strictEqual(await promptFor(AI_PROMPT_KEY.REPLY_DRAFT, other.organizationId, "default"), "default")
    const { data: listed } = await client.staff.listAiPrompts({ organizationId: fixture.organizationId })
    assert.strictEqual(listed.items.find(item => item.promptKey === "REPLY_DRAFT")?.source, "ORGANIZATION")

    // reset: back to the global prompt (here the default)
    assert.strictEqual((await client.staff.resetAiPromptToDefault({ promptKey: "REPLY_DRAFT", organizationId: fixture.organizationId })).status, 200)
    clearPromptCache()
    assert.strictEqual(await promptFor(AI_PROMPT_KEY.REPLY_DRAFT, fixture.organizationId, "default"), "default")
    assert.strictEqual((await client.staff.resetAiPromptToDefault({ promptKey: "REPLY_DRAFT", organizationId: fixture.organizationId })).status, 409)
  })

  void it("activating replaces the version in use; the history keeps them all; an organization's own flags a changed global one", async() => {
    await loginAs(staff.email)
    const first = await saveDraft(AI_PROMPT_KEY.TRANSCRIPTION_SPEAKERS, "First.")
    const second = await saveDraft(AI_PROMPT_KEY.TRANSCRIPTION_SPEAKERS, "Second.")
    // previewing speakers needs a finished transcription: marked previewed directly
    await service("aiPromptVersions").update(first.version.id, { previewedAt: new Date() })
    await service("aiPromptVersions").update(second.version.id, { previewedAt: new Date() })

    await client.staff.activateAiPromptVersion({ versionId: first.version.id })
    await client.staff.activateAiPromptVersion({ versionId: second.version.id })
    const { data: history } = await client.staff.getAiPromptHistory({ promptKey: "TRANSCRIPTION_SPEAKERS", organizationId: fixture.organizationId })
    assert.deepStrictEqual(history.items.map(version => [version.id, version.active]), [[second.version.id, true], [first.version.id, false]])

    // the global one changes after the organization's was written from the default
    const global = await saveDraft(AI_PROMPT_KEY.TRANSCRIPTION_SPEAKERS, "Global.", null)
    await service("aiPromptVersions").update(global.version.id, { previewedAt: new Date() })
    try {
      await client.staff.activateAiPromptVersion({ versionId: global.version.id })
      const { data } = await client.staff.listAiPrompts({ organizationId: fixture.organizationId })
      const speakers = data.items.find(item => item.promptKey === "TRANSCRIPTION_SPEAKERS")
      assert.strictEqual(speakers?.source, "ORGANIZATION")
      assert.strictEqual(speakers.globalChanged, true)
      assert.strictEqual(speakers.global?.id, global.version.id)
    } finally {
      // the global prompt is every organization's: never left changed by a test
      await client.staff.resetAiPromptToDefault({ promptKey: "TRANSCRIPTION_SPEAKERS" })
    }

    const { data: audit } = await client.staff.listStaffAuditLog({
      filters: [{ field: "action", operator: "IS_ANY_OF", values: ["AI_PROMPT_ACTIVATED"] }],
    })
    const activation = audit.items.find(entry => entry.details.versionId === second.version.id)
    assert.strictEqual(activation?.details.previousVersionId, first.version.id)
  })
})
