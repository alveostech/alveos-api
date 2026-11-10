import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

void describe("issues", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetDepartmentId: number }
  let statuses: { id: number, name: string, kind: string }[]
  let customerTypeId: number
  let internalTypeId: number

  const doneStatus = () => statuses.find(status => status.kind === "DONE")?.id ?? 0
  const openStatuses = () => statuses.filter(status => status.kind === "OPEN").map(status => status.id)

  const create = async(title: string, extra: Partial<Parameters<typeof client.issues.createIssue>[0]> = {}) => {
    const { status, data } = await client.issues.createIssue({ handler, title, typeId: internalTypeId, priority: "MEDIUM", ...extra })
    assert.strictEqual(status, 200, `createIssue "${title}"`)
    return data
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name: "Issue desk",
      template: "SUPPORT",
    })
    handler = { targetDepartmentId: department.id }
    // the member works in the department, so issues can be assigned to them
    await client.organizations.setOrganizationUserDepartments({
      handler: { targetOrganizationId: fixture.organizationId },
      userId: fixture.member.id,
      departments: [{ departmentId: department.id, role: "MEMBER" }],
    })
    statuses = (await client.issueStatuses.listIssueStatuses({ handler })).data
    const types = (await client.issueTypes.listIssueTypes({ handler })).data
    customerTypeId = types.find(type => type.hasRequester)?.id ?? 0
    internalTypeId = types.find(type => !type.hasRequester)?.id ?? 0
  })

  after(async() => {
    // deleting the organization cascades to the department, its statuses, types and issues
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("createIssue:200 numbers issues per department, starting in the first Open status", async() => {
    const first = await create("  Coffee machine leaks  ")
    const second = await create("Grinder is blocked")
    assert.strictEqual(first.title, "Coffee machine leaks")
    assert.match(first.key, /^ISS-\d+$/)
    assert.strictEqual(second.number, first.number + 1)
    assert.strictEqual(first.status.id, statuses[0]?.id)
    assert.strictEqual(first.closedAt, null)
    assert.strictEqual(first.assignee, null)
  })

  void it("createIssue:400 for an archived type, a requester on a type without one, an assignee outside the department", async() => {
    const { data: archived } = await client.issueTypes.createIssueType({ handler, name: "Old type", color: "ZINC" })
    await client.issueTypes.setIssueTypeArchived({ handler, typeId: archived.id, archived: true })
    const archivedType = await client.issues.createIssue({ handler, title: "Nope", typeId: archived.id, priority: "LOW" })
    assert.strictEqual(archivedType.status, 400)

    const requester = await client.issues.createIssue({ handler, title: "Nope", typeId: internalTypeId, priority: "LOW", requesterName: "Bar Centrale" })
    assert.strictEqual(requester.status, 400)
    const withRequester = await create("Milk frother is noisy", { typeId: customerTypeId, requesterName: "Bar Centrale" })
    assert.strictEqual(withRequester.requesterName, "Bar Centrale")

    // the org admin isn't a member of the department
    const outsider = await client.issues.createIssue({ handler, title: "Nope", typeId: internalTypeId, priority: "LOW", assigneeId: fixture.admin.id })
    assert.strictEqual(outsider.status, 400)
  })

  void it("updateIssue:200 logs each change once, closing and reopening with the status kind", async() => {
    const issue = await create("Pump makes a noise")

    const closed = await client.issues.updateIssue({ handler, issueId: issue.id, statusId: doneStatus(), priority: "URGENT" })
    assert.strictEqual(closed.status, 200)
    assert.strictEqual(closed.data.status.kind, "DONE")
    assert.notStrictEqual(closed.data.closedAt, null)
    assert.strictEqual(closed.data.priority, "URGENT")

    // the same values again change nothing and log nothing
    await client.issues.updateIssue({ handler, issueId: issue.id, statusId: doneStatus(), priority: "URGENT" })

    const reopened = await client.issues.updateIssue({
      handler,
      issueId: issue.id,
      statusId: openStatuses()[0],
      reopenReason: "The pump is noisy again",
      assigneeId: fixture.member.id,
      due: "2026-12-01",
      labels: ["pump", " pump ", "noise"],
    })
    assert.strictEqual(reopened.data.closedAt, null)
    assert.strictEqual(reopened.data.assignee?.id, fixture.member.id)
    assert.strictEqual(reopened.data.due, "2026-12-01")
    assert.deepStrictEqual(reopened.data.labels, ["pump", "noise"])

    const { status, data } = await client.issues.getIssue({ handler, issueId: issue.id })
    assert.strictEqual(status, 200)
    assert.deepStrictEqual(data.events.map(event => event.kind), [
      "CREATED",
      "STATUS_CHANGED",
      "PRIORITY_CHANGED",
      "STATUS_CHANGED",
      "ASSIGNEE_CHANGED",
      "DUE_CHANGED",
      "LABELS_CHANGED",
    ])
    assert.strictEqual(data.events[0]?.actor?.id, fixture.admin.id)
    assert.ok(data.refs.statuses.some(ref => ref.id === doneStatus()))
    assert.ok(data.refs.people.some(ref => ref.id === fixture.member.id))
  })

  void it("updateIssue:400 for a status of another department or an assignee outside it", async() => {
    const issue = await create("Descaling reminder")
    const { data: other } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name: "Other issue desk",
    })
    const [foreignStatus] = (await client.issueStatuses.listIssueStatuses({ handler: { targetDepartmentId: other.id } })).data
    assert.ok(foreignStatus)

    const status = await client.issues.updateIssue({ handler, issueId: issue.id, statusId: foreignStatus.id })
    assert.strictEqual(status.status, 400)
    const assignee = await client.issues.updateIssue({ handler, issueId: issue.id, assigneeId: fixture.admin.id })
    assert.strictEqual(assignee.status, 400)
  })

  void it("getIssue / updateIssue:404 for an issue of another department", async() => {
    const issue = await create("Belongs here")
    const { data: other } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name: "Elsewhere desk",
    })
    const otherHandler = { targetDepartmentId: other.id }

    assert.strictEqual((await client.issues.getIssue({ handler: otherHandler, issueId: issue.id })).status, 404)
    assert.strictEqual((await client.issues.updateIssue({ handler: otherHandler, issueId: issue.id, priority: "LOW" })).status, 404)
  })

  void it("getIssue / updateIssue by targetIssueId:200 in the issue's department, 400 with two targets, 403 for anyone else", async() => {
    const issue = await create("Opened from a link")
    const issueHandler = { targetIssueId: issue.id }

    const detail = await client.issues.getIssue({ handler: issueHandler, issueId: issue.id })
    assert.strictEqual(detail.status, 200)
    assert.strictEqual(detail.data.id, issue.id)
    const updated = await client.issues.updateIssue({ handler: issueHandler, issueId: issue.id, priority: "HIGH" })
    assert.strictEqual(updated.status, 200)
    assert.strictEqual(updated.data.priority, "HIGH")

    const both = await client.issues.getIssue({ handler: { ...handler, ...issueHandler }, issueId: issue.id })
    assert.strictEqual(both.status, 400)
    // no issue, no department to hold a role in
    assert.strictEqual((await client.issues.getIssue({ handler: { targetIssueId: 2147483647 }, issueId: 2147483647 })).status, 403)

    const outsider = await addOrganizationMember(fixture.organizationId, "issue-outsider")
    await loginAs(outsider.email)
    try {
      assert.strictEqual((await client.issues.getIssue({ handler: issueHandler, issueId: issue.id })).status, 403)
      assert.strictEqual((await client.issues.updateIssue({ handler: issueHandler, issueId: issue.id, priority: "LOW" })).status, 403)
    } finally {
      await loginAs(fixture.admin.email)
    }
  })

  void it("listDepartmentIssues:200 filters by structured filters, 400 for a filter that doesn't fit its field", async() => {
    const tagged = await create("Filter: 100% leaking", { priority: "HIGH", labels: ["filter-test"], due: "2026-11-15", assigneeId: fixture.member.id })
    const plain = await create("Filter: plain", { priority: "LOW", labels: ["filter-test"] })
    const ids = async(filters: Parameters<typeof client.issues.listDepartmentIssues>[0]["filters"]) => {
      const { status, data } = await client.issues.listDepartmentIssues({
        handler,
        nItems: 100,
        filters: [{ field: "label", operator: "IS_ANY_OF", values: ["filter-test"] }, ...(filters ?? [])],
      })
      assert.strictEqual(status, 200)
      return data.items.map(item => item.id).sort()
    }

    assert.deepStrictEqual(await ids([]), [tagged.id, plain.id].sort())
    assert.deepStrictEqual(await ids([{ field: "priority", operator: "IS_ANY_OF", values: ["HIGH"] }]), [tagged.id])
    // "is none of" keeps the unassigned ones
    assert.deepStrictEqual(await ids([{ field: "assignee", operator: "IS_NONE_OF", values: [String(fixture.member.id)] }]), [plain.id])
    // the % is taken literally
    assert.deepStrictEqual(await ids([{ field: "title", operator: "CONTAINS", values: ["100%"] }]), [tagged.id])
    assert.deepStrictEqual(await ids([{ field: "due", operator: "BETWEEN", values: ["2026-11-01", "2026-11-30"] }]), [tagged.id])
    assert.deepStrictEqual(await ids([{ field: "statusKind", operator: "IS_ANY_OF", values: ["DONE"] }]), [])

    const misfit = await client.issues.listDepartmentIssues({
      handler,
      filters: [{ field: "status", operator: "BEFORE", values: ["2026-01-01"] }],
    })
    assert.strictEqual(misfit.status, 400)
  })

  void it("listDepartmentIssues:200 pages through every issue once, in a stable order", async() => {
    const { data: all } = await client.issues.listDepartmentIssues({ handler, nItems: 100, sorter: "priority" })
    const seen: number[] = []
    for (let page = 1; page <= Math.ceil(all.pagination.totalItems / 2); page++) {
      const { data } = await client.issues.listDepartmentIssues({ handler, page, nItems: 2, sorter: "priority" })
      seen.push(...data.items.map(item => item.id))
    }
    assert.deepStrictEqual(seen, all.items.map(item => item.id))
    // URGENT first
    assert.strictEqual(all.items[0]?.priority, "URGENT")
  })

  void it("listDepartmentIssueLabels:200 lists the labels in use, alphabetically", async() => {
    const { status, data } = await client.issues.listDepartmentIssueLabels({ handler })
    assert.strictEqual(status, 200)
    assert.deepStrictEqual(data, [...data].sort())
    assert.ok(data.includes("filter-test"))
  })

  void it("listMyIssues:200 lists only my assignments, hidden once I leave the department", async() => {
    await loginAs(fixture.member.email)
    try {
      const mine = await client.issues.listMyIssues({ nItems: 100 })
      assert.strictEqual(mine.status, 200)
      assert.ok(mine.data.items.length > 0)
      assert.ok(mine.data.items.every(item => item.assignee?.id === fixture.member.id))

      // a department member can work issues too
      const created = await client.issues.createIssue({ handler, title: "From a member", typeId: internalTypeId, priority: "LOW" })
      assert.strictEqual(created.status, 200)
    } finally {
      await loginAs(fixture.admin.email)
    }

    await client.organizations.setOrganizationUserDepartments({
      handler: { targetOrganizationId: fixture.organizationId },
      userId: fixture.member.id,
      departments: [],
    })
    await loginAs(fixture.member.email)
    try {
      const afterLeaving = await client.issues.listMyIssues({ nItems: 100 })
      assert.strictEqual(afterLeaving.data.pagination.totalItems, 0)

      const denied = await client.issues.listDepartmentIssues({ handler })
      assert.strictEqual(denied.status, 403)
    } finally {
      await loginAs(fixture.admin.email)
      await client.organizations.setOrganizationUserDepartments({
        handler: { targetOrganizationId: fixture.organizationId },
        userId: fixture.member.id,
        departments: [{ departmentId: handler.targetDepartmentId, role: "MEMBER" }],
      })
    }
  })

  void it("issue counts on statuses and types, kind locked while in use, deleting a status moves its issues", async() => {
    const { data: temporary } = await client.issueStatuses.createIssueStatus({ handler, name: "Temporary", kind: "OPEN" })
    const moved = await create("Moves on delete", { statusId: temporary.id })

    const { data: listed } = await client.issueStatuses.listIssueStatuses({ handler })
    assert.strictEqual(listed.find(status => status.id === temporary.id)?.issueCount, 1)
    const { data: types } = await client.issueTypes.listIssueTypes({ handler })
    assert.ok((types.find(type => type.id === internalTypeId)?.issueCount ?? 0) > 0)

    const kind = await client.issueStatuses.updateIssueStatus({ handler, statusId: temporary.id, kind: "WAITING" })
    assert.strictEqual(kind.status, 409)

    const noReplacement = await client.issueStatuses.deleteIssueStatus({ handler, statusId: temporary.id })
    assert.strictEqual(noReplacement.status, 400)

    const deleted = await client.issueStatuses.deleteIssueStatus({ handler, statusId: temporary.id, replacementStatusId: doneStatus() })
    assert.strictEqual(deleted.status, 200)
    assert.strictEqual(deleted.data.movedIssues, 1)

    const { data: issue } = await client.issues.getIssue({ handler, issueId: moved.id })
    assert.strictEqual(issue.status.id, doneStatus())
    assert.notStrictEqual(issue.closedAt, null)
    assert.strictEqual(issue.events.at(-1)?.kind, "STATUS_CHANGED")
  })
})
