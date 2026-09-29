import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { createOrganizationFixture, loginAs } from "./_fixtures"

void describe("organizations", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetOrganizationId: number }

  before(async() => {
    fixture = await createOrganizationFixture()
    handler = { targetOrganizationId: fixture.organizationId }
    await loginAs(fixture.admin.email)
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  // first in the suite: it relies on the fixture's fresh state (2 members, 1 admin, no departments)
  void it("getOrganizationSummary:200 with the counts, blocked members counted apart", async() => {
    const fresh = await client.organizations.getOrganizationSummary({ handler })
    assert.strictEqual(fresh.status, 200)
    assert.deepStrictEqual(fresh.data, { users: 2, admins: 1, blocked: 0, departments: 0 })

    await client.organizations.updateOrganizationUser({ handler, userId: fixture.member.id, blocked: true })
    try {
      const withBlocked = await client.organizations.getOrganizationSummary({ handler })
      assert.deepStrictEqual(withBlocked.data, { users: 2, admins: 1, blocked: 1, departments: 0 })
    } finally {
      await client.organizations.updateOrganizationUser({ handler, userId: fixture.member.id, blocked: false })
    }
  })

  void it("getOrganizationSummary:403 for a non-admin member", async() => {
    await loginAs(fixture.member.email)
    try {
      const { status } = await client.organizations.getOrganizationSummary({ handler })
      assert.strictEqual(status, 403)
    } finally {
      await loginAs(fixture.admin.email)
    }
  })

  void it("setOrganizationUserDepartments:200, reflected in listOrganizationUsers", async() => {
    const { data: support } = await client.departments.createDepartment({ handler, name: "Support" })
    const { data: billing } = await client.departments.createDepartment({ handler, name: "Billing" })

    const set = await client.organizations.setOrganizationUserDepartments({
      handler,
      userId: fixture.member.id,
      departments: [
        { departmentId: support.id, role: "MEMBER" },
        { departmentId: billing.id, role: "ADMIN" },
      ],
    })
    assert.strictEqual(set.status, 200)
    assert.strictEqual(set.data.departments.length, 2)

    // replacing the list: Billing is dropped, Support becomes ADMIN
    const replaced = await client.organizations.setOrganizationUserDepartments({
      handler,
      userId: fixture.member.id,
      departments: [{ departmentId: support.id, role: "ADMIN" }],
    })
    assert.strictEqual(replaced.status, 200)

    const { status, data } = await client.organizations.listOrganizationUsers({ handler, nItems: 100 })
    assert.strictEqual(status, 200)
    const member = data.items.find(({ id }) => id === fixture.member.id)
    assert.ok(member)
    assert.strictEqual(member.blocked, false)
    assert.deepStrictEqual(member.departments, [{ id: support.id, name: "Support", role: "ADMIN" }])
  })

  void it("setOrganizationUserDepartments:400 on duplicates, 404 on an unknown department", async() => {
    const { data: department } = await client.departments.createDepartment({ handler, name: "Sales" })

    const duplicates = await client.organizations.setOrganizationUserDepartments({
      handler,
      userId: fixture.member.id,
      departments: [
        { departmentId: department.id, role: "MEMBER" },
        { departmentId: department.id, role: "ADMIN" },
      ],
    })
    assert.strictEqual(duplicates.status, 400)

    const unknown = await client.organizations.setOrganizationUserDepartments({
      handler,
      userId: fixture.member.id,
      departments: [{ departmentId: -1, role: "MEMBER" }],
    })
    assert.strictEqual(unknown.status, 404)
  })

  void it("updateOrganizationUser:403 on yourself, 404 on a non-member", async() => {
    const self = await client.organizations.updateOrganizationUser({ handler, userId: fixture.admin.id, role: "MEMBER" })
    assert.strictEqual(self.status, 403)

    const stranger = await client.organizations.updateOrganizationUser({ handler, userId: -1, role: "MEMBER" })
    assert.strictEqual(stranger.status, 404)
  })

  void it("updateOrganizationUser:200, a blocked member loses access to the organization", async() => {
    const blocked = await client.organizations.updateOrganizationUser({ handler, userId: fixture.member.id, blocked: true })
    assert.strictEqual(blocked.status, 200)
    assert.strictEqual(blocked.data.blocked, true)
    assert.strictEqual(blocked.data.role, "MEMBER")

    await loginAs(fixture.member.email)
    try {
      const { status } = await client.organizations.listOrganizationUsers({ handler })
      assert.strictEqual(status, 403)

      const me = await client.auth.me({})
      assert.ok(!me.data.organizationUsers.some(({ organizationId }) => organizationId === fixture.organizationId))
    } finally {
      await loginAs(fixture.admin.email)
    }

    const unblocked = await client.organizations.updateOrganizationUser({ handler, userId: fixture.member.id, blocked: false })
    assert.strictEqual(unblocked.status, 200)
    assert.strictEqual(unblocked.data.blocked, false)
  })

  void it("removeOrganizationUser:403 on yourself, 200 on a member, then 404", async() => {
    const self = await client.organizations.removeOrganizationUser({ handler, userId: fixture.admin.id })
    assert.strictEqual(self.status, 403)

    const removed = await client.organizations.removeOrganizationUser({ handler, userId: fixture.member.id })
    assert.strictEqual(removed.status, 200)

    const again = await client.organizations.removeOrganizationUser({ handler, userId: fixture.member.id })
    assert.strictEqual(again.status, 404)
  })
})
