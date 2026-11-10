import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

void describe("issues in a project", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let organization: { targetOrganizationId: number }
  let department: { targetDepartmentId: number }
  let projectHandler: { targetProjectId: number }
  let typeId: number
  // in the department and the project
  let insider: { id: number, email: string }
  // in the department, outside the project
  let colleague: { id: number, email: string }
  // in the project, in another department
  let outsiderMember: { id: number, email: string }
  // in the department as its admin, outside the project
  let departmentAdmin: { id: number, email: string }

  const createIssue = async(title: string, projectId: number | null = projectHandler.targetProjectId, extra = {}) => {
    await loginAs(insider.email)
    const { status, data } = await client.issues.createIssue({ handler: department, title, typeId, priority: "MEDIUM", projectId, ...extra })
    assert.strictEqual(status, 200, `createIssue "${title}"`)
    return data
  }

  const boardTitles = async() => {
    const { data } = await client.issues.listDepartmentIssues({ handler: department, nItems: 100 })
    return data.items.map(item => item.title)
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    organization = { targetOrganizationId: fixture.organizationId }
    insider = fixture.member
    colleague = await addOrganizationMember(fixture.organizationId, "project-colleague")
    outsiderMember = await addOrganizationMember(fixture.organizationId, "project-outsider-member")
    departmentAdmin = await addOrganizationMember(fixture.organizationId, "project-department-admin")

    await loginAs(fixture.admin.email)
    const { data: support } = await client.departments.createDepartment({ handler: organization, name: "Support", template: "SUPPORT" })
    const { data: development } = await client.departments.createDepartment({ handler: organization, name: "Development", template: "SUPPORT" })
    department = { targetDepartmentId: support.id }
    const join = (userId: number, departmentId: number, role: "ADMIN" | "MEMBER") =>
      client.organizations.setOrganizationUserDepartments({ handler: organization, userId, departments: [{ departmentId, role }] })
    await join(insider.id, support.id, "MEMBER")
    await join(colleague.id, support.id, "MEMBER")
    await join(departmentAdmin.id, support.id, "ADMIN")
    await join(outsiderMember.id, development.id, "MEMBER")
    typeId = (await client.issueTypes.listIssueTypes({ handler: department })).data.find(type => !type.hasRequester)?.id ?? 0

    const { data: project } = await client.projects.createProject({
      handler: department,
      name: "Rollout",
      members: [{ userId: insider.id, role: "MEMBER" }, { userId: outsiderMember.id, role: "MEMBER" }],
    })
    projectHandler = { targetProjectId: project.id }
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("createIssue:400 a project the actor isn't in", async() => {
    await loginAs(colleague.email)
    const { status } = await client.issues.createIssue({ handler: department, title: "Nope", typeId, priority: "LOW", projectId: projectHandler.targetProjectId })
    assert.strictEqual(status, 400)
  })

  void it("listProjectIssues:200 and summary counts; outsiders get 403", async() => {
    const issue = await createIssue("Counted")
    assert.strictEqual(issue.project?.id, projectHandler.targetProjectId)

    await loginAs(outsiderMember.email)
    const { status, data } = await client.issues.listProjectIssues({ handler: projectHandler, nItems: 100 })
    assert.strictEqual(status, 200)
    assert.ok(data.items.some(item => item.id === issue.id))
    const { data: project } = await client.projects.getProject({ handler: projectHandler })
    assert.ok(project.issueCounts.OPEN >= 1)
    assert.strictEqual(project.health, "ON_TRACK")
    assert.strictEqual(project.departments[0]?.id, department.targetDepartmentId)

    await loginAs(colleague.email)
    assert.strictEqual((await client.issues.listProjectIssues({ handler: projectHandler })).status, 403)
  })

  void it("a project member outside the department works on the issue, but can't share or move it", async() => {
    const issue = await createIssue("Across departments")
    const handler = { targetIssueId: issue.id }

    await loginAs(outsiderMember.email)
    const { status, data } = await client.issues.getIssue({ handler, issueId: issue.id })
    assert.strictEqual(status, 200)
    assert.strictEqual(data.access, "PROJECT")
    const options = await client.issues.getIssueEditOptions({ handler, issueId: issue.id })
    assert.strictEqual(options.status, 200)
    assert.ok(options.data.people.some(person => person.id === outsiderMember.id))
    assert.ok(options.data.people.some(person => person.id === colleague.id))

    const updated = await client.issues.updateIssue({ handler, issueId: issue.id, priority: "HIGH", assigneeId: outsiderMember.id })
    assert.strictEqual(updated.status, 200)
    assert.strictEqual((await client.issues.postIssueMessage({ handler, issueId: issue.id, body: "On it", internal: false })).status, 200)
    assert.strictEqual((await client.issues.shareIssue({ handler, issueId: issue.id, userId: colleague.id })).status, 403)
    assert.strictEqual((await client.issues.listIssueTransferTargets({ handler, issueId: issue.id })).status, 403)
  })

  void it("PROJECT_ISSUE only opens the issue named: another id in the body is refused", async() => {
    const inProject = await createIssue("Way in")
    const plain = await createIssue("Department only", null)
    await loginAs(outsiderMember.email)
    const { status } = await client.issues.getIssue({ handler: { targetIssueId: inProject.id }, issueId: plain.id })
    assert.strictEqual(status, 403)
    assert.strictEqual((await client.issues.getIssue({ handler: { targetIssueId: plain.id }, issueId: plain.id })).status, 403)
  })

  void it("project issues are hidden from department members outside the project", async() => {
    const hidden = await createIssue("Hidden from colleagues")
    const open = await createIssue("Open to the department", null)

    await loginAs(colleague.email)
    const titles = await boardTitles()
    assert.ok(!titles.includes(hidden.title))
    assert.ok(titles.includes(open.title))
    assert.strictEqual((await client.issues.getIssue({ handler: { targetIssueId: hidden.id }, issueId: hidden.id })).status, 403)
    assert.strictEqual((await client.issues.getIssue({ handler: department, issueId: hidden.id })).status, 403)
    assert.strictEqual((await client.issues.updateIssue({ handler: department, issueId: hidden.id, priority: "LOW" })).status, 403)
    const all = await client.issues.listOrganizationIssues({ handler: organization, nItems: 100 })
    assert.ok(!all.data.items.some(item => item.id === hidden.id))

    for (const email of [departmentAdmin.email, fixture.admin.email, insider.email]) {
      await loginAs(email)
      assert.ok((await boardTitles()).includes(hidden.title), email)
      assert.strictEqual((await client.issues.getIssue({ handler: department, issueId: hidden.id })).status, 200, email)
    }
  })

  void it("someone an issue directly involves sees it: assigned, mentioned, or shared", async() => {
    const assigned = await createIssue("Assigned to a colleague")
    await client.issues.updateIssue({ handler: department, issueId: assigned.id, assigneeId: colleague.id })
    const mentioned = await createIssue("Mentions a colleague")
    await client.issues.postIssueMessage({ handler: department, issueId: mentioned.id, body: "Look", internal: false, mentionedUserIds: [colleague.id] })

    await loginAs(colleague.email)
    assert.strictEqual((await client.issues.getIssue({ handler: department, issueId: assigned.id })).status, 200)
    assert.strictEqual((await client.issues.getIssue({ handler: department, issueId: mentioned.id })).status, 200)
    const mine = await client.issues.listMyIssues({ nItems: 100 })
    assert.ok(mine.data.items.some(item => item.id === assigned.id))
  })

  void it("updateIssue: moving into and out of a project is logged", async() => {
    const issue = await createIssue("Moves", null)
    const moved = await client.issues.updateIssue({ handler: department, issueId: issue.id, projectId: projectHandler.targetProjectId })
    assert.strictEqual(moved.data.project?.id, projectHandler.targetProjectId)
    const out = await client.issues.updateIssue({ handler: department, issueId: issue.id, projectId: null })
    assert.strictEqual(out.data.project, null)

    const { data } = await client.issues.getIssue({ handler: department, issueId: issue.id })
    assert.strictEqual(data.events.filter(event => event.kind === "PROJECT_CHANGED").length, 2)
    assert.ok(data.refs.projects.some(project => project.id === projectHandler.targetProjectId))
  })

  void it("deleting a project keeps its issues, out of any project", async() => {
    await loginAs(fixture.admin.email)
    const { data: project } = await client.projects.createProject({ handler: department, name: "Short lived", members: [{ userId: insider.id, role: "MEMBER" }] })
    const issue = await createIssue("Outlives it", project.id)
    await loginAs(fixture.admin.email)
    await client.projects.updateProject({ handler: { targetProjectId: project.id }, status: "ARCHIVED" })
    await client.projects.deleteProject({ handler: organization, projectId: project.id })
    const { data } = await client.issues.getIssue({ handler: department, issueId: issue.id })
    assert.strictEqual(data.project, null)
  })

  void it("access settings: who shares, who manages members, whether a share names the project", async() => {
    const issue = await createIssue("Settings")
    const guest = await addOrganizationMember(fixture.organizationId, "project-guest")
    await loginAs(fixture.admin.email)
    await client.projects.updateProject({ handler: projectHandler, shareIssues: "ADMINS" })
    await loginAs(insider.email)
    assert.strictEqual((await client.issues.shareIssue({ handler: department, issueId: issue.id, userId: outsiderMember.id })).status, 403)

    await loginAs(fixture.admin.email)
    await client.projects.updateProject({ handler: projectHandler, shareIssues: "MEMBERS" })
    await loginAs(insider.email)
    assert.strictEqual((await client.projects.addProjectMembers({ handler: projectHandler, members: [{ userId: guest.id, role: "MEMBER" }] })).status, 403)
    await loginAs(fixture.admin.email)
    await client.projects.updateProject({ handler: projectHandler, manageMembers: "MEMBERS" })
    await loginAs(insider.email)
    assert.strictEqual((await client.projects.addProjectMembers({ handler: projectHandler, members: [{ userId: guest.id, role: "ADMIN" }] })).status, 403)
    assert.strictEqual((await client.projects.addProjectMembers({ handler: projectHandler, members: [{ userId: guest.id, role: "MEMBER" }] })).status, 200)
    assert.strictEqual((await client.projects.removeProjectMember({ handler: projectHandler, userId: guest.id })).status, 200)

    assert.strictEqual((await client.issues.shareIssue({ handler: department, issueId: issue.id, userId: guest.id })).status, 200)
    await loginAs(guest.email)
    const shared = await client.issues.getIssue({ handler: { targetIssueId: issue.id }, issueId: issue.id })
    assert.strictEqual(shared.data.access, "SHARED")
    assert.strictEqual(shared.data.project, null)
    await loginAs(fixture.admin.email)
    await client.projects.updateProject({ handler: projectHandler, showProjectName: true })
    await loginAs(guest.email)
    const named = await client.issues.getIssue({ handler: { targetIssueId: issue.id }, issueId: issue.id })
    assert.strictEqual(named.data.project?.id, projectHandler.targetProjectId)
  })

  void it("getProjectOverview:200 late work, activity and what waits on me", async() => {
    const late = await createIssue("Late one", projectHandler.targetProjectId, { due: "2020-01-01", assigneeId: insider.id })
    const { data: statuses } = await client.issueStatuses.listIssueStatuses({ handler: department })
    const waiting = statuses.find(status => status.kind === "WAITING")?.id ?? 0
    await client.issues.updateIssue({ handler: department, issueId: late.id, statusId: waiting, priority: "URGENT" })

    const { status, data } = await client.projects.getProjectOverview({ handler: projectHandler })
    assert.strictEqual(status, 200)
    assert.ok(data.progress.some(entry => entry.department.id === department.targetDepartmentId))
    assert.ok(data.activity.some(event => event.kind === "STATUS_CHANGED" && event.issueTitle === "Late one"))
    const { data: project } = await client.projects.getProject({ handler: projectHandler })
    assert.ok(data.overdue.some(item => item.id === late.id))
    assert.ok(data.attention.some(item => item.kind === "OVERDUE" && item.issueId === late.id))
    assert.strictEqual(project.health, "AT_RISK")
  })

  void it("getProjectAudience:200 and listProjectDepartments:200", async() => {
    await loginAs(insider.email)
    const { status, data } = await client.projects.getProjectAudience({ handler: projectHandler })
    assert.strictEqual(status, 200)
    assert.ok(data.orgAdmins.some(person => person.id === fixture.admin.id))
    assert.ok(data.leadAdmins.some(person => person.id === departmentAdmin.id))
    const entry = data.hidden.find(({ department: { id } }) => id === department.targetDepartmentId)
    assert.strictEqual(entry?.hidden, 1, "only the colleague doesn't see it")

    const departments = await client.projects.listProjectDepartments({ handler: projectHandler })
    assert.strictEqual(departments.data[0]?.department.id, department.targetDepartmentId)
    assert.ok(departments.data[0].statuses.length > 0)
  })

  void it("listProjectDepartments:200 types and assignees in use, for a member outside the department too", async() => {
    await createIssue("Assigned for the chips", projectHandler.targetProjectId, { assigneeId: insider.id })

    await loginAs(outsiderMember.email)
    const { status, data } = await client.projects.listProjectDepartments({ handler: projectHandler })
    assert.strictEqual(status, 200)
    const lead = data.find(entry => entry.department.id === department.targetDepartmentId)
    assert.deepStrictEqual(lead?.issueTypes.map(({ id }) => id), [typeId])
    assert.ok(lead.assignees.some(({ id }) => id === insider.id))
    assert.ok(new Set(lead.assignees.map(({ id }) => id)).size === lead.assignees.length, "each assignee once")
  })
})
