import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import { eq } from "drizzle-orm"
import client from "$sdk/client"
import { aiUsageTable, usersTable } from "$schemas"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { ACCOUNT_ROLE } from "$types/users"
import { drizzle, postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { createAccount, createOrganizationFixture, loginAs, logout } from "./_fixtures"

/** A usage row of the fixture's organization, already priced: what the staff dashboard sums. */
const costRow = (organizationId: number, userId: number | null, costMicroUsd: number | null, operation = AI_USAGE_OPERATION.ASSISTANT) =>
  drizzle.insert(aiUsageTable).values({ organizationId, userId, operation, modelId: "test-platform", inputTokens: 100, outputTokens: 10, costMicroUsd })

void describe("staff platform dashboard", () => {
  let staff: Awaited<ReturnType<typeof createAccount>>
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>

  before(async() => {
    staff = await createAccount("platform-staff")
    await service("users").update(staff.id, { role: ACCOUNT_ROLE.STAFF })
    fixture = await createOrganizationFixture()
    // $1.50 by the admin, $0.25 by the member, $2 of background work, one call without a price
    await costRow(fixture.organizationId, fixture.admin.id, 1_500_000)
    await costRow(fixture.organizationId, fixture.member.id, 250_000, AI_USAGE_OPERATION.REPLY_DRAFT)
    await costRow(fixture.organizationId, null, 2_000_000, AI_USAGE_OPERATION.KNOWLEDGE_INDEXING)
    await costRow(fixture.organizationId, fixture.admin.id, null)
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("staff only", async() => {
    logout()
    assert.strictEqual((await client.staff.getPlatformOverview({})).status, 401)

    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.staff.getPlatformOverview({})).status, 403)
    assert.strictEqual((await client.staff.listPlatformOrganizations({})).status, 403)
    assert.strictEqual((await client.staff.listPlatformUsers({})).status, 403)
    assert.strictEqual((await client.staff.getPlatformAiUsage({})).status, 403)
    assert.strictEqual((await client.staff.getPlatformOrganizationUsage({ organizationId: fixture.organizationId })).status, 403)
  })

  void it("a signed-in request marks the user active, at most once an hour", async() => {
    await loginAs(fixture.member.email)
    await client.auth.me({})
    const [first] = await drizzle.select({ at: usersTable.lastActiveAt }).from(usersTable).where(eq(usersTable.id, fixture.member.id))
    assert.ok(first?.at)

    await client.auth.me({})
    const [second] = await drizzle.select({ at: usersTable.lastActiveAt }).from(usersTable).where(eq(usersTable.id, fixture.member.id))
    assert.strictEqual(second?.at?.getTime(), first.at.getTime())
  })

  void it("getPlatformOverview counts organizations, people and this month's cost", async() => {
    await loginAs(staff.email)
    const { status, data } = await client.staff.getPlatformOverview({})
    assert.strictEqual(status, 200)
    assert.ok(data.organizations >= 1)
    assert.ok(data.users.staff >= 1)
    assert.ok(data.users.active30Days >= 1)
    assert.ok(data.aiCost.thisMonthUsd >= 3.75)
    assert.ok(data.aiCost.unpricedCallsThisMonth >= 1)
  })

  void it("listPlatformOrganizations: the organization's numbers, searchable by name, sortable by cost", async() => {
    await loginAs(staff.email)
    const organization = await service("organizations").get(fixture.organizationId)
    assert.ok(organization)

    const { status, data } = await client.staff.listPlatformOrganizations({ q: organization.name })
    assert.strictEqual(status, 200)
    const row = data.items.find(item => item.id === fixture.organizationId)
    assert.ok(row)
    assert.strictEqual(row.members, 2)
    assert.strictEqual(row.aiCostThisMonthUsd, 3.75)
    assert.ok(row.lastActivityAt)

    const byCost = await client.staff.listPlatformOrganizations({ sorter: "-aiCost", nItems: 100 })
    const costs = byCost.data.items.map(item => item.aiCostThisMonthUsd)
    assert.deepStrictEqual(costs, [...costs].sort((a, b) => b - a))
  })

  void it("getPlatformOrganizationUsage: cost per operation, per day and per person", async() => {
    await loginAs(staff.email)
    const { status, data } = await client.staff.getPlatformOrganizationUsage({ organizationId: fixture.organizationId })
    assert.strictEqual(status, 200)
    assert.strictEqual(data.costUsd, 3.75)
    assert.strictEqual(data.calls, 4)
    assert.strictEqual(data.unpricedCalls, 1)
    assert.strictEqual(data.byOperation.find(row => row.operation === "KNOWLEDGE_INDEXING")?.costUsd, 2)
    assert.strictEqual(data.byDay.reduce((total, day) => total + day.costUsd, 0), 3.75)
    // background work has no person: the admin first, then the member
    assert.deepStrictEqual(data.byUser.map(row => row.user.id), [fixture.admin.id, fixture.member.id])

    assert.strictEqual((await client.staff.getPlatformOrganizationUsage({ organizationId: 0 })).status, 404)
    const backwards = await client.staff.getPlatformOrganizationUsage({
      organizationId: fixture.organizationId,
      from: new Date().toISOString(),
      to: new Date(Date.now() - 1000).toISOString(),
    })
    assert.strictEqual(backwards.status, 400)
  })

  void it("getPlatformAiUsage: the platform's cost, with the organization among the costliest", async() => {
    await loginAs(staff.email)
    const { status, data } = await client.staff.getPlatformAiUsage({})
    assert.strictEqual(status, 200)
    assert.ok(data.costUsd >= 3.75)
    assert.ok(data.byOrganization.length >= 1)
  })

  void it("listPlatformUsers: memberships and this month's cost, filtered by organization and role", async() => {
    await loginAs(staff.email)
    const { status, data } = await client.staff.listPlatformUsers({ organizationId: fixture.organizationId, sorter: "-aiCost" })
    assert.strictEqual(status, 200)
    assert.deepStrictEqual(data.items.map(item => item.id), [fixture.admin.id, fixture.member.id])
    const [admin] = data.items
    assert.ok(admin)
    assert.strictEqual(admin.aiCostThisMonthUsd, 1.5)
    assert.strictEqual(admin.organizations[0]?.id, fixture.organizationId)

    const staffOnly = await client.staff.listPlatformUsers({ role: "STAFF", q: staff.email })
    assert.deepStrictEqual(staffOnly.data.items.map(item => item.id), [staff.id])
  })
})
