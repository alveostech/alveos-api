import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { ACCOUNT_ROLE } from "$types/users"
import { postgresInstance } from "$utils/drizzle/instance"
import { OrganizationSuspendedError, generateText } from "$utils/llm"
import { forgetOrganizationSuspension } from "$utils/organizationSuspension"
import service from "$utils/service"
import { addOrganizationMember, createAccount, createOrganizationFixture, loginAs, logout, meStatusWith, loginElsewhere, PASSWORD } from "./_fixtures"

const SUSPENDED = 423

// The SDK types `data` as the 200 body only: read a refusal's `reason` past it
const reasonOf = (data: unknown) => (data as { reason?: string }).reason

void describe("staff blocking", () => {
  let staff: Awaited<ReturnType<typeof createAccount>>
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let guest: Awaited<ReturnType<typeof addOrganizationMember>>
  let organization: { targetOrganizationId: number }
  let department: { targetDepartmentId: number }
  let project: { targetProjectId: number }
  let issueId: number
  let typeId: number

  const block = async() => {
    await loginAs(staff.email)
    const { status } = await client.staff.staffBlockOrganization({ organizationId: fixture.organizationId, reason: "Unpaid invoices" })
    assert.strictEqual(status, 200)
  }

  const unblock = async() => {
    await loginAs(staff.email)
    const { status } = await client.staff.staffUnblockOrganization({ organizationId: fixture.organizationId })
    assert.strictEqual(status, 200)
  }

  before(async() => {
    staff = await createAccount("blocking-staff")
    await service("users").update(staff.id, { role: ACCOUNT_ROLE.STAFF })
    fixture = await createOrganizationFixture()
    organization = { targetOrganizationId: fixture.organizationId }

    await loginAs(fixture.admin.email)
    const { data: created } = await client.departments.createDepartment({ handler: organization, name: "Blocked desk", template: "SUPPORT" })
    department = { targetDepartmentId: created.id }
    typeId = (await client.issueTypes.listIssueTypes({ handler: department })).data.find(type => !type.hasRequester)?.id ?? 0
    const { data: issue } = await client.issues.createIssue({ handler: department, title: "Before the block", typeId, priority: "MEDIUM" })
    issueId = issue.id
    const { status: projectStatus, data: createdProject } = await client.projects.createProject({ handler: department, name: "Blocked rollout", members: [{ userId: fixture.admin.id, role: "ADMIN" }] })
    assert.strictEqual(projectStatus, 200, JSON.stringify(createdProject))
    project = { targetProjectId: createdProject.id }

    guest = await addOrganizationMember(fixture.organizationId, "blocking-guest")
    await client.issues.shareIssue({ handler: department, issueId, userId: guest.id })
  })

  after(async() => {
    await unblock().catch(() => undefined)
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("staff only, and you can't block yourself", async() => {
    logout()
    assert.strictEqual((await client.staff.staffBlockOrganization({ organizationId: fixture.organizationId, reason: "x" })).status, 401)

    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.staff.staffBlockOrganization({ organizationId: fixture.organizationId, reason: "x" })).status, 403)
    assert.strictEqual((await client.staff.staffBlockUser({ userId: fixture.member.id, reason: "x" })).status, 403)

    await loginAs(staff.email)
    assert.strictEqual((await client.staff.staffBlockUser({ userId: staff.id, reason: "x" })).status, 400)
    assert.strictEqual((await client.staff.staffBlockOrganization({ organizationId: fixture.organizationId, reason: "" })).status, 400)
  })

  void it("a blocked organization: members still read, every write is refused, whatever it targets", async() => {
    await block()
    try {
      await loginAs(fixture.admin.email)
      // organization
      assert.strictEqual((await client.organizations.getOrganization({ handler: organization })).status, 200)
      const department2 = await client.departments.createDepartment({ handler: organization, name: "Refused", template: "SUPPORT" })
      assert.strictEqual(department2.status, SUSPENDED)
      assert.strictEqual(reasonOf(department2.data), "ORGANIZATION_SUSPENDED")
      // department
      assert.strictEqual((await client.issues.listDepartmentIssues({ handler: department })).status, 200)
      assert.strictEqual((await client.issues.createIssue({ handler: department, title: "Refused", typeId, priority: "MEDIUM" })).status, SUSPENDED)
      // issue
      assert.strictEqual((await client.issues.getIssue({ handler: { targetIssueId: issueId }, issueId })).status, 200)
      assert.strictEqual((await client.issues.postIssueMessage({ handler: { targetIssueId: issueId }, issueId, body: "Refused", internal: true })).status, SUSPENDED)
      // project
      assert.strictEqual((await client.projects.getProject({ handler: project })).status, 200)
      assert.strictEqual((await client.projects.updateProject({ handler: project, name: "Refused" })).status, SUSPENDED)

      // shared issue: someone outside the department it was shared with
      await loginAs(guest.email)
      assert.strictEqual((await client.issues.getIssue({ handler: { targetIssueId: issueId }, issueId })).status, 200)
      assert.strictEqual((await client.issues.postIssueMessage({ handler: { targetIssueId: issueId }, issueId, body: "Refused", internal: false })).status, SUSPENDED)

      // the members' session says so, for the banner
      const { data: me } = await client.auth.me({})
      const membership = me.organizationUsers.find(row => row.organization.id === fixture.organizationId)
      assert.ok(membership?.organization.blockedAt)
    } finally {
      await unblock()
    }

    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.projects.updateProject({ handler: project, name: "Renamed after" })).status, 200)
  })

  void it("a blocked organization reaches no language model", async() => {
    await block()
    try {
      // this process's cache, apart from the server's
      forgetOrganizationSuspension(fixture.organizationId)
      await assert.rejects(
        generateText({ system: "s", prompt: "p", usage: { organizationId: fixture.organizationId, userId: null, operation: AI_USAGE_OPERATION.ASSISTANT } }),
        OrganizationSuspendedError,
      )
    } finally {
      await unblock()
      forgetOrganizationSuspension(fixture.organizationId)
    }
  })

  void it("the staff sees and filters blocked organizations; blocking twice is a conflict", async() => {
    await block()
    try {
      const { data } = await client.staff.listPlatformOrganizations({ blocked: true, nItems: 100 })
      const row = data.items.find(item => item.id === fixture.organizationId)
      assert.strictEqual(row?.blockedReason, "Unpaid invoices")
      assert.strictEqual((await client.staff.staffBlockOrganization({ organizationId: fixture.organizationId, reason: "Again" })).status, 409)
      assert.ok((await client.staff.getPlatformOverview({})).data.blockedOrganizations >= 1)

      // members don't see why
      await loginAs(fixture.admin.email)
      const { data: own } = await client.organizations.getOrganization({ handler: organization })
      assert.strictEqual((own as Record<string, unknown>).blockedReason, undefined)
    } finally {
      await unblock()
    }

    const { data } = await client.staff.listStaffAuditLog({
      filters: [{ field: "targetOrganization", operator: "IS_ANY_OF", values: [String(fixture.organizationId)] }],
    })
    assert.deepStrictEqual(data.items.slice(0, 2).map(entry => entry.action), ["ORGANIZATION_UNBLOCKED", "ORGANIZATION_BLOCKED"])
  })

  void it("a blocked user is signed out everywhere and can't sign in until unblocked", async() => {
    const account = await createAccount("blocked-user")
    const cookie = await loginElsewhere(account.email, PASSWORD)

    await loginAs(staff.email)
    assert.strictEqual((await client.staff.staffBlockUser({ userId: account.id, reason: "Abuse" })).status, 200)
    assert.strictEqual(await meStatusWith(cookie), 401)
    assert.strictEqual((await client.staff.listPlatformUsers({ blocked: true, q: account.email })).data.items[0]?.id, account.id)

    assert.strictEqual((await client.staff.staffUnblockUser({ userId: account.id })).status, 200)
    await loginAs(account.email)
    assert.strictEqual((await client.auth.me({})).status, 200)

    await loginAs(staff.email)
    const { data } = await client.staff.listStaffAuditLog({
      filters: [{ field: "targetUser", operator: "IS_ANY_OF", values: [String(account.id)] }],
    })
    assert.deepStrictEqual(data.items.map(entry => entry.action), ["USER_UNBLOCKED", "USER_BLOCKED"])
  })
})
