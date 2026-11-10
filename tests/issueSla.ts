import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

const MINUTE_MS = 60 * 1000
const target = { firstResponseHours: 2, resolutionHours: 8 }
const SLA_TARGETS = { URGENT: target, HIGH: target, MEDIUM: target, LOW: { firstResponseHours: 4, resolutionHours: 24 } }

void describe("issue SLA", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetDepartmentId: number }
  let colleague: { id: number, email: string }
  let slaTypeId: number
  let plainTypeId: number
  const statusOf = { OPEN: 0, WAITING: 0, DONE: 0 }

  const createIssue = async(title: string, typeId = slaTypeId) => {
    await loginAs(fixture.member.email)
    const { status, data } = await client.issues.createIssue({ handler, title, typeId, priority: "MEDIUM" })
    assert.strictEqual(status, 200, `createIssue "${title}"`)
    return data
  }

  // a reason goes along: only reopening a closed issue needs it
  const moveTo = (issueId: number, kind: keyof typeof statusOf) =>
    client.issues.updateIssue({ handler, issueId, statusId: statusOf[kind], reopenReason: "Not solved after all" })

  /** Moves the issue's clock back, as if it was opened (and its current stop started) `minutes` earlier. */
  const shiftBack = async(issueId: number, minutes: number) => {
    const issue = await service("issues").getOrFail(issueId)
    const back = (date: Date | null) => date && new Date(date.getTime() - minutes * MINUTE_MS)
    await service("issues").update(issueId, { openedAt: back(issue.openedAt) ?? issue.openedAt, slaStoppedSince: back(issue.slaStoppedSince) })
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    colleague = await addOrganizationMember(fixture.organizationId, "sla-colleague")
    const organization = { targetOrganizationId: fixture.organizationId }
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({ handler: organization, name: "Support", template: "SUPPORT" })
    handler = { targetDepartmentId: department.id }
    for (const person of [fixture.member, colleague]) {
      await client.organizations.setOrganizationUserDepartments({
        handler: organization,
        userId: person.id,
        departments: [{ departmentId: department.id, role: "MEMBER" }],
      })
    }
    // internal types: a message from someone other than the creator is the first response
    const { data: types } = await client.issueTypes.listIssueTypes({ handler })
    slaTypeId = types.find(type => !type.hasRequester)?.id ?? 0
    await client.issueTypes.updateIssueType({ handler, typeId: slaTypeId, slaEnabled: true, slaTargets: SLA_TARGETS })
    plainTypeId = (await client.issueTypes.createIssueType({ handler, name: "No SLA", color: "ZINC" })).data.id
    for (const status of (await client.issueStatuses.listIssueStatuses({ handler })).data) {
      statusOf[status.kind] ||= status.id
    }
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("a new issue works towards its first response, due after the type's target", async() => {
    const issue = await createIssue("Needs a first answer")
    assert.strictEqual(issue.sla?.target, "FIRST_RESPONSE")
    assert.strictEqual(issue.sla.paused, false)
    const minutesLeft = (new Date(issue.sla.dueAt).getTime() - Date.now()) / MINUTE_MS
    assert.ok(minutesLeft > 118 && minutesLeft <= 120, `${minutesLeft} minutes left`)

    const plain = await createIssue("No SLA here", plainTypeId)
    assert.strictEqual(plain.sla, null)
  })

  void it("someone else's message is the first response; the creator's own isn't", async() => {
    const issue = await createIssue("Who answers")
    await shiftBack(issue.id, 30)
    const issueHandler = { targetIssueId: issue.id }

    await client.issues.postIssueMessage({ handler: issueHandler, issueId: issue.id, body: "Adding details", internal: true })
    assert.strictEqual((await service("issues").getOrFail(issue.id)).firstResponseMinutes, null)

    await loginAs(colleague.email)
    await client.issues.postIssueMessage({ handler: issueHandler, issueId: issue.id, body: "On it", internal: true })
    const { data } = await client.issues.getIssue({ handler: issueHandler, issueId: issue.id })
    assert.strictEqual(data.slaDetail?.firstResponse.metInMinutes, 30)
    assert.strictEqual(data.sla?.target, "RESOLUTION")
  })

  void it("Waiting stops the clock, and the stop moves the due date", async() => {
    const issue = await createIssue("Waits for parts")
    assert.strictEqual((await moveTo(issue.id, "WAITING")).data.sla?.paused, true)
    await shiftBack(issue.id, 60)
    await loginAs(fixture.member.email)
    await moveTo(issue.id, "OPEN")

    const { data } = await client.issues.getIssue({ handler: { targetIssueId: issue.id }, issueId: issue.id })
    assert.strictEqual(data.slaDetail?.pausedMinutes, 60)
    assert.strictEqual(data.sla?.paused, false)
    const minutesLeft = (new Date(data.sla.dueAt).getTime() - Date.now()) / MINUTE_MS
    assert.ok(minutesLeft > 118 && minutesLeft <= 120, "the hour waiting doesn't count")
  })

  void it("Done ends it, and reopening goes on from where it was", async() => {
    const issue = await createIssue("Fixed quickly")
    await shiftBack(issue.id, 45)
    const done = await moveTo(issue.id, "DONE")
    assert.strictEqual(done.data.sla, null)
    const { data } = await client.issues.getIssue({ handler: { targetIssueId: issue.id }, issueId: issue.id })
    assert.strictEqual(data.slaDetail?.resolution.resolvedInMinutes, 45)

    await shiftBack(issue.id, 600)
    const reopened = await moveTo(issue.id, "OPEN")
    const minutesLeft = (new Date(reopened.data.sla?.dueAt ?? 0).getTime() - Date.now()) / MINUTE_MS
    assert.ok(minutesLeft > 73 && minutesLeft <= 75, "the 10 hours in Done don't count")
  })

  void it("a priority change moves the due date, from the opening", async() => {
    const issue = await createIssue("Less urgent after all")
    const { data } = await client.issues.updateIssue({ handler, issueId: issue.id, priority: "LOW" })
    const minutesLeft = (new Date(data.sla?.dueAt ?? 0).getTime() - Date.now()) / MINUTE_MS
    assert.ok(minutesLeft > 238 && minutesLeft <= 240)
  })
})
