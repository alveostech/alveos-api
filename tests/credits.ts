import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { aiUsageTable } from "$schemas"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { ACCOUNT_ROLE } from "$types/users"
import { drizzle, postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { createAccount, createOrganizationFixture, loginAs } from "./_fixtures"

// The SDK types `data` as the 200 body only: read a refusal's `reason` past it
const reasonOf = (data: unknown) => (data as { reason?: string }).reason

void describe("AI credits", () => {
  let staff: Awaited<ReturnType<typeof createAccount>>
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetOrganizationId: number }
  let issueId: number

  /** This month's AI spend of the fixture organization, as already priced calls: 1 credit = 10,000 micro-USD. */
  const spend = (credits: number, operation = AI_USAGE_OPERATION.ASSISTANT) =>
    drizzle.insert(aiUsageTable).values({
      organizationId: fixture.organizationId,
      userId: null,
      operation,
      modelId: "test-credits",
      inputTokens: 1,
      costMicroUsd: credits * 10_000,
    })

  const credits = async() => {
    const { status, data } = await client.organizations.getOrganizationCredits({ handler })
    assert.strictEqual(status, 200)
    return data
  }

  before(async() => {
    staff = await createAccount("credits-staff")
    await service("users").update(staff.id, { role: ACCOUNT_ROLE.STAFF })
    fixture = await createOrganizationFixture()
    handler = { targetOrganizationId: fixture.organizationId }

    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({ handler, name: "Credits desk", template: "SUPPORT" })
    const departmentHandler = { targetDepartmentId: department.id }
    const typeId = (await client.issueTypes.listIssueTypes({ handler: departmentHandler })).data.find(type => !type.hasRequester)?.id ?? 0
    const { data: issue } = await client.issues.createIssue({ handler: departmentHandler, title: "Out of credits", typeId, priority: "MEDIUM" })
    issueId = issue.id
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("an organization starts without a limit; its admins and the staff read its credits, members don't", async() => {
    await loginAs(fixture.admin.email)
    const data = await credits()
    assert.strictEqual(data.monthlyCredits, null)
    assert.strictEqual(data.limitCredits, null)
    assert.strictEqual(data.exhausted, false)

    await loginAs(fixture.member.email)
    assert.strictEqual((await client.organizations.getOrganizationCredits({ handler })).status, 403)
    await loginAs(staff.email)
    assert.strictEqual((await client.organizations.getOrganizationCredits({ handler })).status, 200)
  })

  void it("only the staff sets the plan and grants credits", async() => {
    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.staff.setOrganizationCreditPlan({ organizationId: fixture.organizationId, monthlyCredits: 1, overageEnabled: false, overageCapCredits: null })).status, 403)
    assert.strictEqual((await client.staff.grantOrganizationCredits({ organizationId: fixture.organizationId, credits: 1, reason: "x" })).status, 403)
  })

  void it("used credits are the month's AI cost; top-ups add to the allowance; previews don't count", async() => {
    await spend(50)
    // the staff's preview of a prompt on this organization: internal cost
    await spend(1000, AI_USAGE_OPERATION.PROMPT_PREVIEW)

    await loginAs(staff.email)
    const plan = await client.staff.setOrganizationCreditPlan({ organizationId: fixture.organizationId, monthlyCredits: 100, overageEnabled: false, overageCapCredits: null })
    assert.strictEqual(plan.status, 200)
    assert.strictEqual(plan.data.usedCredits, 50)
    assert.strictEqual(plan.data.remainingCredits, 50)

    const granted = await client.staff.grantOrganizationCredits({ organizationId: fixture.organizationId, credits: 10, reason: "Launch week" })
    assert.strictEqual(granted.data.includedCredits, 110)
    assert.strictEqual(granted.data.remainingCredits, 60)

    const { data } = await client.staff.listOrganizationCreditGrants({ organizationId: fixture.organizationId })
    assert.deepStrictEqual(data.items.map(grant => [grant.credits, grant.reason, grant.author?.id]), [[10, "Launch week", staff.id]])
  })

  void it("out of credits: what a person asks of AI is refused with CREDITS_EXHAUSTED; overage lets it go on", async() => {
    await spend(100)
    await loginAs(staff.email)
    // setting the plan again also drops the server's cached answer
    const plan = await client.staff.setOrganizationCreditPlan({ organizationId: fixture.organizationId, monthlyCredits: 100, overageEnabled: false, overageCapCredits: null })
    assert.strictEqual(plan.data.exhausted, true)
    assert.strictEqual(plan.data.remainingCredits, 0)

    await loginAs(fixture.admin.email)
    const refused = await client.issues.draftIssueReply({ handler: { targetIssueId: issueId }, issueId })
    assert.strictEqual(refused.status, 402)
    assert.strictEqual(reasonOf(refused.data), "CREDITS_EXHAUSTED")

    await loginAs(staff.email)
    const overage = await client.staff.setOrganizationCreditPlan({ organizationId: fixture.organizationId, monthlyCredits: 100, overageEnabled: true, overageCapCredits: 500 })
    assert.strictEqual(overage.data.exhausted, false)
    assert.strictEqual(overage.data.limitCredits, 610)
    assert.strictEqual(overage.data.overageCredits, 40)

    const { data } = await client.staff.listStaffAuditLog({
      filters: [{ field: "targetOrganization", operator: "IS_ANY_OF", values: [String(fixture.organizationId)] }],
    })
    assert.ok(data.items.some(entry => entry.action === "CREDITS_GRANTED"))
    assert.ok(data.items.some(entry => entry.action === "CREDIT_PLAN_SET"))
  })
})
