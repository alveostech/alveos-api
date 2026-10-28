import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { createOrganizationFixture, loginAs } from "./_fixtures"

void describe("issueStatuses", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetDepartmentId: number }

  before(async() => {
    fixture = await createOrganizationFixture()
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name: "Status desk",
      template: "SUPPORT",
    })
    handler = { targetDepartmentId: department.id }
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  const names = async() => (await client.issueStatuses.listIssueStatuses({ handler })).data.map(status => status.name)

  void it("createDepartment seeds the template's statuses, in board order", async() => {
    const { status, data } = await client.issueStatuses.listIssueStatuses({ handler })
    assert.strictEqual(status, 200)
    assert.deepStrictEqual(data.map(current => current.kind), ["OPEN", "OPEN", "WAITING", "DONE"])
    assert.deepStrictEqual(data.map(current => current.position), [0, 1, 2, 3])
  })

  void it("createIssueStatus:200 at the end, then 409 on a duplicate name", async() => {
    const created = await client.issueStatuses.createIssueStatus({ handler, name: "  In review  ", kind: "OPEN" })
    assert.strictEqual(created.status, 200)
    assert.strictEqual(created.data.name, "In review")
    assert.strictEqual(created.data.position, 4)

    const duplicate = await client.issueStatuses.createIssueStatus({ handler, name: "In review", kind: "OPEN" })
    assert.strictEqual(duplicate.status, 409)
  })

  void it("moveIssueStatus:200 reorders the board", async() => {
    const { data: created } = await client.issueStatuses.createIssueStatus({ handler, name: "Triage", kind: "OPEN" })

    const { status, data } = await client.issueStatuses.moveIssueStatus({ handler, statusId: created.id, position: 0 })
    assert.strictEqual(status, 200)
    assert.strictEqual(data[0]?.id, created.id)
    assert.deepStrictEqual(data.map(current => current.position), data.map((_, index) => index))
    assert.strictEqual((await names())[0], "Triage")
  })

  void it("updateIssueStatus:200 renames, 409 when it would leave no Done status", async() => {
    const { data: statuses } = await client.issueStatuses.listIssueStatuses({ handler })
    const done = statuses.find(current => current.kind === "DONE")
    assert.ok(done)

    const renamed = await client.issueStatuses.updateIssueStatus({ handler, statusId: done.id, name: "Solved" })
    assert.strictEqual(renamed.status, 200)
    assert.strictEqual(renamed.data.name, "Solved")
    assert.strictEqual(renamed.data.kind, "DONE")

    const lastDone = await client.issueStatuses.updateIssueStatus({ handler, statusId: done.id, kind: "OPEN" })
    assert.strictEqual(lastDone.status, 409)
  })

  void it("deleteIssueStatus:200 closes the gap, 409 on the last Done status", async() => {
    const { data: created } = await client.issueStatuses.createIssueStatus({ handler, name: "Temporary", kind: "WAITING" })

    const deleted = await client.issueStatuses.deleteIssueStatus({ handler, statusId: created.id })
    assert.strictEqual(deleted.status, 200)
    const { data: statuses } = await client.issueStatuses.listIssueStatuses({ handler })
    assert.ok(!statuses.some(current => current.id === created.id))
    assert.deepStrictEqual(statuses.map(current => current.position), statuses.map((_, index) => index))

    const done = statuses.find(current => current.kind === "DONE")
    assert.ok(done)
    const lastDone = await client.issueStatuses.deleteIssueStatus({ handler, statusId: done.id })
    assert.strictEqual(lastDone.status, 409)
  })

  void it("404 for a status of another department", async() => {
    const { data: other } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name: "Other status desk",
    })
    const { data: otherStatuses } = await client.issueStatuses.listIssueStatuses({ handler: { targetDepartmentId: other.id } })
    const foreign = otherStatuses[0]
    assert.ok(foreign)

    const { status } = await client.issueStatuses.updateIssueStatus({ handler, statusId: foreign.id, name: "Hijacked" })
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
      const list = await client.issueStatuses.listIssueStatuses({ handler })
      assert.strictEqual(list.status, 200)

      const create = await client.issueStatuses.createIssueStatus({ handler, name: "Not allowed", kind: "OPEN" })
      assert.strictEqual(create.status, 403)
    } finally {
      await loginAs(fixture.admin.email)
    }
  })
})
