import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { createOrganizationFixture, loginAs } from "./_fixtures"

void describe("issueTypes", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetDepartmentId: number }

  before(async() => {
    fixture = await createOrganizationFixture()
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name: "Type desk",
      template: "SUPPORT",
    })
    handler = { targetDepartmentId: department.id }
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("createDepartment seeds the template's types, with one customer type", async() => {
    const { status, data } = await client.issueTypes.listIssueTypes({ handler })
    assert.strictEqual(status, 200)
    assert.strictEqual(data.length, 2)
    assert.deepStrictEqual(data.map(type => type.hasRequester), [true, false])
    assert.strictEqual(data[0]?.slaEnabled, true)
  })

  void it("createIssueType:200 with every behaviour off, then 409 on a duplicate name", async() => {
    const created = await client.issueTypes.createIssueType({ handler, name: "  Escalation  ", color: "RED" })
    assert.strictEqual(created.status, 200)
    assert.strictEqual(created.data.name, "Escalation")
    assert.strictEqual(created.data.hasRequester, false)
    assert.strictEqual(created.data.slaEnabled, false)
    assert.strictEqual(created.data.archived, false)
    assert.strictEqual(created.data.slaTargets.URGENT.firstResponseHours, 1)

    const duplicate = await client.issueTypes.createIssueType({ handler, name: "Escalation", color: "BLUE" })
    assert.strictEqual(duplicate.status, 409)
  })

  void it("updateIssueType:200 changes behaviour and SLA targets, 409 on a second requester", async() => {
    const { data: created } = await client.issueTypes.createIssueType({ handler, name: "Warranty", color: "AMBER" })
    const slaTargets = {
      URGENT: { firstResponseHours: 2, resolutionHours: 8 },
      HIGH: { firstResponseHours: 4, resolutionHours: 24 },
      MEDIUM: { firstResponseHours: 8, resolutionHours: 48 },
      LOW: { firstResponseHours: 24, resolutionHours: 120 },
    }

    const updated = await client.issueTypes.updateIssueType({ handler, typeId: created.id, slaEnabled: true, slaTargets, color: "GREEN" })
    assert.strictEqual(updated.status, 200)
    assert.strictEqual(updated.data.slaEnabled, true)
    assert.strictEqual(updated.data.color, "GREEN")
    assert.deepStrictEqual(updated.data.slaTargets, slaTargets)
    assert.strictEqual(updated.data.name, "Warranty")

    const secondRequester = await client.issueTypes.updateIssueType({ handler, typeId: created.id, hasRequester: true })
    assert.strictEqual(secondRequester.status, 409)
  })

  void it("setIssueTypeArchived:200 archives and restores", async() => {
    const { data: created } = await client.issueTypes.createIssueType({ handler, name: "Legacy", color: "ZINC" })

    const archived = await client.issueTypes.setIssueTypeArchived({ handler, typeId: created.id, archived: true })
    assert.strictEqual(archived.status, 200)
    assert.strictEqual(archived.data.archived, true)

    const restored = await client.issueTypes.setIssueTypeArchived({ handler, typeId: created.id, archived: false })
    assert.strictEqual(restored.data.archived, false)
  })

  void it("404 for a type of another department", async() => {
    const { data: other } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name: "Other type desk",
    })
    const { data: otherTypes } = await client.issueTypes.listIssueTypes({ handler: { targetDepartmentId: other.id } })
    const foreign = otherTypes[0]
    assert.ok(foreign)

    const { status } = await client.issueTypes.setIssueTypeArchived({ handler, typeId: foreign.id, archived: true })
    assert.strictEqual(status, 404)
  })

  void it("department members read, only admins write", async() => {
    await client.organizations.setOrganizationUserDepartments({
      handler: { targetOrganizationId: fixture.organizationId },
      userId: fixture.member.id,
      departments: [{ departmentId: handler.targetDepartmentId, role: "MEMBER" }],
    })
    await loginAs(fixture.member.email)

    try {
      const list = await client.issueTypes.listIssueTypes({ handler })
      assert.strictEqual(list.status, 200)

      const create = await client.issueTypes.createIssueType({ handler, name: "Not allowed", color: "RED" })
      assert.strictEqual(create.status, 403)
    } finally {
      await loginAs(fixture.admin.email)
    }
  })
})
