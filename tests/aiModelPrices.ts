import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import { setTimeout as sleep } from "node:timers/promises"
import { eq } from "drizzle-orm"
import client from "$sdk/client"
import { aiUsageTable } from "$schemas"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { ACCOUNT_ROLE } from "$types/users"
import { recordAiUsage } from "$utils/aiUsage"
import { drizzle, postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { createAccount, createOrganizationFixture, loginAs, logout } from "./_fixtures"

/** A model id no other run uses: its prices and usage are this test's alone. */
const uniqueModel = (label: string) => `test-${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

const usageRow = (organizationId: number, modelId: string, amounts: { inputTokens: number, outputTokens?: number, audioSeconds?: number }) =>
  drizzle
    .insert(aiUsageTable)
    .values({ organizationId, userId: null, operation: AI_USAGE_OPERATION.ASSISTANT, modelId, ...amounts })
    .returning()
    .then(([row]) => {
      assert.ok(row)
      return row
    })

const costOf = async(id: number) => {
  const [row] = await drizzle.select({ cost: aiUsageTable.costMicroUsd }).from(aiUsageTable).where(eq(aiUsageTable.id, id))
  return row?.cost
}

const modelIn = async(modelId: string) => {
  const { data } = await client.staff.listAiModelPrices({})
  return data.items.find(item => item.modelId === modelId)
}

void describe("AI model prices", () => {
  let staff: Awaited<ReturnType<typeof createAccount>>
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>

  before(async() => {
    staff = await createAccount("prices-staff")
    await service("users").update(staff.id, { role: ACCOUNT_ROLE.STAFF })
    fixture = await createOrganizationFixture()
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("staff only", async() => {
    logout()
    assert.strictEqual((await client.staff.listAiModelPrices({})).status, 401)

    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.staff.listAiModelPrices({})).status, 403)
    assert.strictEqual((await client.staff.setAiModelPrice({ modelId: uniqueModel("x"), inputUsdPerMTok: 1, outputUsdPerMTok: 1 })).status, 403)
  })

  void it("a used model without a price is listed with its unpriced calls; pricing it costs them", async() => {
    await loginAs(staff.email)
    const modelId = uniqueModel("unpriced")
    const row = await usageRow(fixture.organizationId, modelId, { inputTokens: 1_000_000, outputTokens: 500_000 })

    const listed = await modelIn(modelId)
    assert.ok(listed)
    assert.strictEqual(listed.price, null)
    assert.strictEqual(listed.unpricedCalls, 1)

    const { status, data } = await client.staff.setAiModelPrice({ modelId, inputUsdPerMTok: 3, outputUsdPerMTok: 15 })
    assert.strictEqual(status, 200)
    assert.strictEqual(data.pricedCalls, 1)
    assert.strictEqual(data.price.inputUsdPerMTok, 3)
    assert.strictEqual(data.price.author?.id, staff.id)
    // 1 MTok in at $3 + 0.5 MTok out at $15 = $10.50
    assert.strictEqual(await costOf(row.id), 10_500_000)
    assert.strictEqual((await modelIn(modelId))?.unpricedCalls, 0)
  })

  void it("a new price applies from now on: calls already priced keep their cost, the old price is history", async() => {
    await loginAs(staff.email)
    const modelId = uniqueModel("change")
    const old = await usageRow(fixture.organizationId, modelId, { inputTokens: 1_000_000 })
    await client.staff.setAiModelPrice({ modelId, inputUsdPerMTok: 1, outputUsdPerMTok: 2 })
    assert.strictEqual(await costOf(old.id), 1_000_000)

    const { data } = await client.staff.setAiModelPrice({ modelId, inputUsdPerMTok: 4, outputUsdPerMTok: 8 })
    assert.strictEqual(data.pricedCalls, 0)
    assert.strictEqual(await costOf(old.id), 1_000_000)

    const listed = await modelIn(modelId)
    assert.ok(listed)
    assert.strictEqual(listed.price?.inputUsdPerMTok, 4)
    assert.deepStrictEqual(listed.history.map(price => price.inputUsdPerMTok), [4, 1])
  })

  void it("recordAiUsage stores the cost at the current price, and null for an unpriced model", async() => {
    await loginAs(staff.email)
    const priced = uniqueModel("record")
    const unpriced = uniqueModel("record-none")
    await client.staff.setAiModelPrice({ modelId: priced, inputUsdPerMTok: 2, outputUsdPerMTok: 10 })

    const context = { organizationId: fixture.organizationId, userId: null, operation: AI_USAGE_OPERATION.ASSISTANT }
    recordAiUsage(context, { modelId: priced, inputTokens: 500_000, outputTokens: 100_000 })
    recordAiUsage(context, { modelId: unpriced, inputTokens: 10 })
    // recording isn't awaited: give it a moment
    await sleep(500)

    const rows = await drizzle.select().from(aiUsageTable).where(eq(aiUsageTable.organizationId, fixture.organizationId))
    // $1 in + $1 out
    assert.strictEqual(rows.find(row => row.modelId === priced)?.costMicroUsd, 2_000_000)
    assert.strictEqual(rows.find(row => row.modelId === unpriced)?.costMicroUsd, null)
  })

  void it("audio is priced by the minute; without that price a transcription stays unpriced", async() => {
    await loginAs(staff.email)
    const modelId = uniqueModel("audio")
    const row = await usageRow(fixture.organizationId, modelId, { inputTokens: 0, audioSeconds: 90 })

    await client.staff.setAiModelPrice({ modelId, inputUsdPerMTok: 0, outputUsdPerMTok: 0 })
    assert.strictEqual(await costOf(row.id), null)

    await client.staff.setAiModelPrice({ modelId, inputUsdPerMTok: 0, outputUsdPerMTok: 0, audioUsdPerMinute: 0.006 })
    // 1.5 minutes at $0.006
    assert.strictEqual(await costOf(row.id), 9000)
  })

  void it("every price set is in the audit log, with the price before it", async() => {
    await loginAs(staff.email)
    const modelId = uniqueModel("audit")
    await client.staff.setAiModelPrice({ modelId, inputUsdPerMTok: 1, outputUsdPerMTok: 1 })
    await client.staff.setAiModelPrice({ modelId, inputUsdPerMTok: 2, outputUsdPerMTok: 1 })

    const { data } = await client.staff.listStaffAuditLog({
      filters: [{ field: "action", operator: "IS_ANY_OF", values: ["AI_MODEL_PRICE_SET"] }],
    })
    const latest = data.items.find(entry => entry.details.modelId === modelId)
    assert.ok(latest)
    assert.strictEqual(latest.actor?.id, staff.id)
    assert.deepStrictEqual(latest.details.before, { inputMicroUsdPerMTok: 1_000_000, outputMicroUsdPerMTok: 1_000_000, audioMicroUsdPerMinute: null })
  })

  void it("refuses a negative or absurd price", async() => {
    await loginAs(staff.email)
    assert.strictEqual((await client.staff.setAiModelPrice({ modelId: uniqueModel("bad"), inputUsdPerMTok: -1, outputUsdPerMTok: 1 })).status, 400)
    assert.strictEqual((await client.staff.setAiModelPrice({ modelId: uniqueModel("bad"), inputUsdPerMTok: 1, outputUsdPerMTok: 5000 })).status, 400)
  })

  void it("getOrganizationAiUsage counts output tokens too", async() => {
    await loginAs(fixture.admin.email)
    await usageRow(fixture.organizationId, uniqueModel("output"), { inputTokens: 10, outputTokens: 7 })

    const { data } = await client.organizations.getOrganizationAiUsage({ handler: { targetOrganizationId: fixture.organizationId } })
    assert.ok(data.outputTokens >= 7)
    assert.strictEqual(data.outputTokens, data.byOperation.reduce((total, row) => total + row.outputTokens, 0))
  })
})
