import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

void describe("departments", () => {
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

  void it("createDepartment:200, then 409 on a duplicate name", async() => {
    const created = await client.departments.createDepartment({ handler, name: "  Support  " })
    assert.strictEqual(created.status, 200)
    assert.strictEqual(created.data.name, "Support")
    assert.strictEqual(created.data.organizationId, fixture.organizationId)

    const duplicate = await client.departments.createDepartment({ handler, name: "Support" })
    assert.strictEqual(duplicate.status, 409)
  })

  void it("createDepartment:400 on a blank name", async() => {
    const { status } = await client.departments.createDepartment({ handler, name: "   " })
    assert.strictEqual(status, 400)
  })

  void it("updateDepartment:200 for an org admin, 403 for an unknown department", async() => {
    const { data: department } = await client.departments.createDepartment({ handler, name: "Billing" })

    const renamed = await client.departments.updateDepartment({
      handler: { targetDepartmentId: department.id },
      name: "Invoicing",
    })
    assert.strictEqual(renamed.status, 200)
    assert.strictEqual(renamed.data.name, "Invoicing")

    // nobody administers a department that doesn't exist, so the role check refuses first
    const missing = await client.departments.updateDepartment({ handler: { targetDepartmentId: -1 }, name: "Nope" })
    assert.strictEqual(missing.status, 403)
  })

  void it("createDepartment derives a free issue prefix, BLANK by default", async() => {
    const first = await client.departments.createDepartment({ handler, name: "Warehouse" })
    const second = await client.departments.createDepartment({ handler, name: "Warranty" })
    assert.strictEqual(first.data.issuePrefix, "WAR")
    assert.strictEqual(second.data.issuePrefix, "WAR2")

    const { data: statuses } = await client.issueStatuses.listIssueStatuses({ handler: { targetDepartmentId: first.data.id } })
    assert.deepStrictEqual(statuses.map(status => status.kind), ["OPEN", "DONE"])
  })

  void it("updateDepartment:200 saves the issue settings, 409 on a prefix in use", async() => {
    const { data: department } = await client.departments.createDepartment({ handler, name: "Repairs" })
    const departmentHandler = { targetDepartmentId: department.id }

    const updated = await client.departments.updateDepartment({
      handler: departmentHandler,
      issuePrefix: "fix",
      autoCloseEnabled: false,
      autoCloseDays: 14,
    })
    assert.strictEqual(updated.status, 200)
    assert.strictEqual(updated.data.issuePrefix, "FIX")
    assert.strictEqual(updated.data.autoCloseEnabled, false)
    assert.strictEqual(updated.data.autoCloseDays, 14)
    assert.strictEqual(updated.data.name, "Repairs")

    const { data: other } = await client.departments.createDepartment({ handler, name: "Returns" })
    const taken = await client.departments.updateDepartment({ handler: { targetDepartmentId: other.id }, issuePrefix: "FIX" })
    assert.strictEqual(taken.status, 409)
  })

  void it("listOrganizationDepartments:200 with memberCount and admins", async() => {
    const { data: department } = await client.departments.createDepartment({ handler, name: "Sales" })
    await client.organizations.setOrganizationUserDepartments({
      handler,
      userId: fixture.member.id,
      departments: [{ departmentId: department.id, role: "ADMIN" }],
    })

    const { status, data } = await client.departments.listOrganizationDepartments({ handler, nItems: 100 })
    assert.strictEqual(status, 200)
    const sales = data.items.find(({ id }) => id === department.id)
    assert.ok(sales)
    assert.strictEqual(sales.memberCount, 1)
    assert.deepStrictEqual(sales.admins.map(({ id }) => id), [fixture.member.id])
  })

  void it("deleteDepartment:409 until archived, then 200, then 404 once it's gone", async() => {
    const { data: department } = await client.departments.createDepartment({ handler, name: "Logistics" })

    assert.strictEqual((await client.departments.deleteDepartment({ handler, departmentId: department.id })).status, 409)
    assert.strictEqual((await client.departments.archiveDepartment({ handler, departmentId: department.id })).status, 200)
    const deleted = await client.departments.deleteDepartment({ handler, departmentId: department.id })
    assert.strictEqual(deleted.status, 200)

    const again = await client.departments.deleteDepartment({ handler, departmentId: department.id })
    assert.strictEqual(again.status, 404)
  })

  // The fixture's member is made admin of a "Helpdesk" department (a name no other test uses);
  // a third person joins the org.
  void describe("as a department admin", () => {
    let departmentHandler: { targetDepartmentId: number }
    let extra: Awaited<ReturnType<typeof addOrganizationMember>>

    before(async() => {
      const created = await client.departments.createDepartment({ handler, name: "Helpdesk" })
      assert.strictEqual(created.status, 200, "setup: creating the Helpdesk department")
      departmentHandler = { targetDepartmentId: created.data.id }
      await client.organizations.setOrganizationUserDepartments({
        handler,
        userId: fixture.member.id,
        departments: [{ departmentId: created.data.id, role: "ADMIN" }],
      })
      extra = await addOrganizationMember(fixture.organizationId, "dept-extra")
      await loginAs(fixture.member.email)
    })

    after(async() => {
      await loginAs(fixture.admin.email)
    })

    void it("updateDepartment:200 renames their own department", async() => {
      const { status, data } = await client.departments.updateDepartment({ handler: departmentHandler, name: "Customer Support" })
      assert.strictEqual(status, 200)
      assert.strictEqual(data.name, "Customer Support")
    })

    void it("addDepartmentUsers:200, skipping who's already in; 400 on duplicates, 404 outside the org", async() => {
      const added = await client.departments.addDepartmentUsers({ handler: departmentHandler, userIds: [extra.id], role: "MEMBER" })
      assert.strictEqual(added.status, 200)
      assert.deepStrictEqual(added.data.addedUserIds, [extra.id])

      const again = await client.departments.addDepartmentUsers({ handler: departmentHandler, userIds: [extra.id], role: "MEMBER" })
      assert.strictEqual(again.status, 200)
      assert.deepStrictEqual(again.data.addedUserIds, [])

      const duplicates = await client.departments.addDepartmentUsers({ handler: departmentHandler, userIds: [extra.id, extra.id], role: "MEMBER" })
      assert.strictEqual(duplicates.status, 400)

      const outsider = await client.departments.addDepartmentUsers({ handler: departmentHandler, userIds: [-1], role: "MEMBER" })
      assert.strictEqual(outsider.status, 404)
    })

    void it("listDepartmentUsers:200 shows the org-scoped block", async() => {
      await loginAs(fixture.admin.email)
      try {
        await client.organizations.updateOrganizationUser({ handler, userId: extra.id, blocked: true })
      } finally {
        await loginAs(fixture.member.email)
      }

      const { status, data } = await client.departments.listDepartmentUsers({ handler: departmentHandler, nItems: 100 })
      assert.strictEqual(status, 200)
      const listed = data.items.find(({ id }) => id === extra.id)
      assert.ok(listed)
      assert.strictEqual(listed.role, "MEMBER")
      assert.strictEqual(listed.blocked, true)

      await loginAs(fixture.admin.email)
      try {
        await client.organizations.updateOrganizationUser({ handler, userId: extra.id, blocked: false })
      } finally {
        await loginAs(fixture.member.email)
      }
    })

    void it("updateDepartmentUser:200, 403 on yourself", async() => {
      const promoted = await client.departments.updateDepartmentUser({ handler: departmentHandler, userId: extra.id, role: "ADMIN" })
      assert.strictEqual(promoted.status, 200)
      assert.strictEqual(promoted.data.role, "ADMIN")

      const self = await client.departments.updateDepartmentUser({ handler: departmentHandler, userId: fixture.member.id, role: "MEMBER" })
      assert.strictEqual(self.status, 403)
    })

    void it("removeDepartmentUser:200, then 404; 403 on yourself", async() => {
      const removed = await client.departments.removeDepartmentUser({ handler: departmentHandler, userId: extra.id })
      assert.strictEqual(removed.status, 200)

      const again = await client.departments.removeDepartmentUser({ handler: departmentHandler, userId: extra.id })
      assert.strictEqual(again.status, 404)

      const self = await client.departments.removeDepartmentUser({ handler: departmentHandler, userId: fixture.member.id })
      assert.strictEqual(self.status, 403)
    })

    void it("an org admin changes their own department membership, never leaving it without an admin", async() => {
      const self = { handler: departmentHandler, userId: fixture.admin.id }
      await loginAs(fixture.admin.email)
      try {
        assert.strictEqual((await client.departments.addDepartmentUsers({ handler: departmentHandler, userIds: [fixture.admin.id], role: "ADMIN" })).status, 200)

        const demoted = await client.departments.updateDepartmentUser({ ...self, role: "MEMBER" })
        assert.strictEqual(demoted.status, 200)
        assert.strictEqual(demoted.data.role, "MEMBER")
        const promoted = await client.departments.updateDepartmentUser({ ...self, role: "ADMIN" })
        assert.strictEqual(promoted.status, 200)
        assert.strictEqual(promoted.data.role, "ADMIN")

        // the only admin left: neither demoted nor removed
        await client.departments.updateDepartmentUser({ handler: departmentHandler, userId: fixture.member.id, role: "MEMBER" })
        assert.strictEqual((await client.departments.updateDepartmentUser({ ...self, role: "MEMBER" })).status, 409)
        assert.strictEqual((await client.departments.removeDepartmentUser(self)).status, 409)

        await client.departments.updateDepartmentUser({ handler: departmentHandler, userId: fixture.member.id, role: "ADMIN" })
        assert.strictEqual((await client.departments.removeDepartmentUser(self)).status, 200)
      } finally {
        await loginAs(fixture.member.email)
      }
    })

    void it("addDepartmentUsers:403 for someone who isn't a department admin", async() => {
      await loginAs(extra.email)
      try {
        const { status } = await client.departments.addDepartmentUsers({ handler: departmentHandler, userIds: [extra.id], role: "MEMBER" })
        assert.strictEqual(status, 403)
      } finally {
        await loginAs(fixture.member.email)
      }
    })
  })

  void it("createDepartment:403 for a non-admin member", async() => {
    await loginAs(fixture.member.email)
    try {
      const { status } = await client.departments.createDepartment({ handler, name: "Not allowed" })
      assert.strictEqual(status, 403)
    } finally {
      await loginAs(fixture.admin.email)
    }
  })
})
