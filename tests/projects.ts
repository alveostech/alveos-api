import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { addOrganizationMember, createOrganizationFixture, loginAs } from "./_fixtures"

void describe("projects", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let other: Awaited<ReturnType<typeof createOrganizationFixture>>
  let organization: { targetOrganizationId: number }
  let lead: { targetDepartmentId: number }
  let support: { targetDepartmentId: number }
  let leadAdmin: { id: number, email: string }
  let outsider: { id: number, email: string }

  const createProject = async(name: string, members: { userId: number, role: "ADMIN" | "MEMBER" }[] = []) => {
    await loginAs(fixture.admin.email)
    const { status, data } = await client.projects.createProject({ handler: lead, name, members })
    assert.strictEqual(status, 200, `createProject "${name}"`)
    return data
  }

  const roleOf = (project: { members: { id: number, role: string }[] }, userId: number) =>
    project.members.find(member => member.id === userId)?.role

  before(async() => {
    fixture = await createOrganizationFixture()
    other = await createOrganizationFixture()
    organization = { targetOrganizationId: fixture.organizationId }
    leadAdmin = await addOrganizationMember(fixture.organizationId, "project-lead-admin")
    outsider = await addOrganizationMember(fixture.organizationId, "project-outsider")

    await loginAs(fixture.admin.email)
    const { data: development } = await client.departments.createDepartment({ handler: organization, name: "Development", template: "BLANK" })
    const { data: helpdesk } = await client.departments.createDepartment({ handler: organization, name: "Helpdesk", template: "BLANK" })
    lead = { targetDepartmentId: development.id }
    support = { targetDepartmentId: helpdesk.id }
    await client.organizations.setOrganizationUserDepartments({
      handler: organization,
      userId: leadAdmin.id,
      departments: [{ departmentId: development.id, role: "ADMIN" }],
    })
    await client.organizations.setOrganizationUserDepartments({
      handler: organization,
      userId: fixture.member.id,
      departments: [{ departmentId: helpdesk.id, role: "MEMBER" }],
    })
  })

  after(async() => {
    await fixture.cleanup()
    await other.cleanup()
    await postgresInstance.end()
  })

  void it("createProject:200 the lead department's admins are always admins", async() => {
    const project = await createProject("Rollout", [{ userId: fixture.member.id, role: "MEMBER" }])
    assert.strictEqual(project.status, "ACTIVE")
    assert.strictEqual(project.leadDepartment.id, lead.targetDepartmentId)
    assert.strictEqual(project.creator?.id, fixture.admin.id)
    assert.strictEqual(project.myRole, null)
    assert.strictEqual(roleOf(project, leadAdmin.id), "ADMIN")
    assert.strictEqual(roleOf(project, fixture.member.id), "MEMBER")
  })

  void it("createProject:400 no admin, someone outside the organization, dates out of order", async() => {
    await loginAs(fixture.admin.email)
    const { data: empty } = await client.departments.createDepartment({ handler: organization, name: "No admins", template: "BLANK" })
    const handler = { targetDepartmentId: empty.id }
    const noAdmin = await client.projects.createProject({ handler, name: "No admin", members: [{ userId: fixture.member.id, role: "MEMBER" }] })
    assert.strictEqual(noAdmin.status, 400)
    const stranger = await client.projects.createProject({ handler: lead, name: "Stranger", members: [{ userId: other.member.id, role: "MEMBER" }] })
    assert.strictEqual(stranger.status, 400)
    const dates = await client.projects.createProject({ handler: lead, name: "Dates", members: [], startDate: "2026-12-01", endDate: "2026-11-01" })
    assert.strictEqual(dates.status, 400)
  })

  void it("createProject:403 a department member, or an admin of another department", async() => {
    await loginAs(fixture.member.email)
    const member = await client.projects.createProject({ handler: support, name: "Nope", members: [] })
    assert.strictEqual(member.status, 403)
    await loginAs(leadAdmin.email)
    const otherDepartment = await client.projects.createProject({ handler: support, name: "Nope", members: [] })
    assert.strictEqual(otherDepartment.status, 403)
  })

  void it("getProject: members, supervision and nobody else", async() => {
    const project = await createProject("Who sees it", [{ userId: fixture.member.id, role: "MEMBER" }])
    const handler = { targetProjectId: project.id }

    await loginAs(fixture.member.email)
    const member = await client.projects.getProject({ handler })
    assert.strictEqual(member.status, 200)
    assert.strictEqual(member.data.myRole, "MEMBER")
    await loginAs(leadAdmin.email)
    assert.strictEqual((await client.projects.getProject({ handler })).status, 200)
    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.projects.getProject({ handler })).status, 200)
    await loginAs(outsider.email)
    assert.strictEqual((await client.projects.getProject({ handler })).status, 403)
    await loginAs(other.admin.email)
    assert.strictEqual((await client.projects.getProject({ handler })).status, 403)
    assert.strictEqual((await client.projects.getProject({ handler: { targetProjectId: 0 } })).status, 403)
  })

  void it("updateProject: admins only; the lead department can't be sent", async() => {
    const project = await createProject("Rename me", [{ userId: fixture.member.id, role: "MEMBER" }])
    const handler = { targetProjectId: project.id }

    await loginAs(fixture.member.email)
    assert.strictEqual((await client.projects.updateProject({ handler, name: "Mine now" })).status, 403)
    await loginAs(leadAdmin.email)
    const { status, data } = await client.projects.updateProject({ handler, name: "  Renamed  ", status: "COMPLETED", endDate: "2026-12-31" })
    assert.strictEqual(status, 200)
    assert.strictEqual(data.name, "Renamed")
    assert.strictEqual(data.status, "COMPLETED")
    assert.strictEqual((await client.projects.updateProject({ handler, startDate: "2027-01-01" })).status, 400)
  })

  void it("listMyProjects and listOrganizationProjects: archived ones only for the organization's admins", async() => {
    const project = await createProject("Listed", [{ userId: fixture.member.id, role: "ADMIN" }])
    const filters = [{ field: "name" as const, operator: "CONTAINS" as const, values: ["listed"] }]

    await loginAs(fixture.member.email)
    const mine = await client.projects.listMyProjects({ handler: organization, filters })
    assert.deepStrictEqual(mine.data.items.map(item => item.id), [project.id])
    assert.strictEqual(mine.data.items[0]?.myRole, "ADMIN")
    assert.strictEqual((await client.projects.listOrganizationProjects({ handler: organization })).status, 403)

    await client.projects.updateProject({ handler: { targetProjectId: project.id }, status: "ARCHIVED" })
    assert.strictEqual((await client.projects.listMyProjects({ handler: organization, filters })).data.items.length, 0)
    await loginAs(fixture.admin.email)
    const all = await client.projects.listOrganizationProjects({ handler: organization, filters })
    assert.deepStrictEqual(all.data.items.map(item => item.id), [project.id])
    assert.strictEqual(all.data.items[0]?.status, "ARCHIVED")
  })

  void it("listVisibleProjects: members and supervision, without archived ones", async() => {
    const project = await createProject("Visible")
    const archived = await createProject("Visible but archived")
    await client.projects.updateProject({ handler: { targetProjectId: archived.id }, status: "ARCHIVED" })
    const filters = [{ field: "name" as const, operator: "CONTAINS" as const, values: ["visible"] }]
    const visibleIds = async(email: string) => {
      await loginAs(email)
      const { status, data } = await client.projects.listVisibleProjects({ handler: organization, filters })
      assert.strictEqual(status, 200)
      return data.items.map(item => item.id)
    }

    assert.deepStrictEqual(await visibleIds(fixture.admin.email), [project.id], "an org admin, not a member")
    assert.deepStrictEqual(await visibleIds(leadAdmin.email), [project.id], "the lead department's admin")
    assert.deepStrictEqual(await visibleIds(outsider.email), [])
  })

  void it("members: add, change and remove, always keeping one admin", async() => {
    const project = await createProject("Team", [{ userId: fixture.member.id, role: "MEMBER" }])
    const handler = { targetProjectId: project.id }

    await loginAs(fixture.member.email)
    assert.strictEqual((await client.projects.addProjectMembers({ handler, members: [{ userId: outsider.id, role: "MEMBER" }] })).status, 403)

    await loginAs(leadAdmin.email)
    const added = await client.projects.addProjectMembers({ handler, members: [
      { userId: outsider.id, role: "MEMBER" },
      { userId: fixture.member.id, role: "ADMIN" },
    ] })
    assert.strictEqual(added.status, 200)
    assert.strictEqual(roleOf(added.data, outsider.id), "MEMBER")
    assert.strictEqual(roleOf(added.data, fixture.member.id), "MEMBER", "someone already in it keeps their role")
    assert.strictEqual((await client.projects.addProjectMembers({ handler, members: [{ userId: other.member.id, role: "MEMBER" }] })).status, 400)

    assert.strictEqual((await client.projects.updateProjectMember({ handler, userId: leadAdmin.id, role: "MEMBER" })).status, 409)
    assert.strictEqual((await client.projects.removeProjectMember({ handler, userId: leadAdmin.id })).status, 409)
    assert.strictEqual((await client.projects.updateProjectMember({ handler, userId: other.member.id, role: "ADMIN" })).status, 404)

    const promoted = await client.projects.updateProjectMember({ handler, userId: outsider.id, role: "ADMIN" })
    assert.strictEqual(roleOf(promoted.data, outsider.id), "ADMIN")
    const removed = await client.projects.removeProjectMember({ handler, userId: leadAdmin.id })
    assert.strictEqual(removed.status, 200)
    assert.strictEqual(roleOf(removed.data, leadAdmin.id), undefined)
    // supervision doesn't depend on being a member
    assert.strictEqual((await client.projects.updateProject({ handler, description: "Still mine to change" })).status, 200)
  })

  void it("listProjectMembers:200 with role and departments, searchable by name or email", async() => {
    const project = await createProject("Directory", [{ userId: fixture.member.id, role: "MEMBER" }])
    const handler = { targetProjectId: project.id }

    await loginAs(fixture.member.email)
    const { status, data } = await client.projects.listProjectMembers({ handler, sorter: "name" })
    assert.strictEqual(status, 200)
    const me = data.items.find(item => item.id === fixture.member.id)
    assert.ok(me)
    assert.strictEqual(me.role, "MEMBER")
    assert.strictEqual(me.blocked, false)
    assert.deepStrictEqual(me.departments.map(department => department.id), [support.targetDepartmentId])

    const search = await client.projects.listProjectMembers({
      handler,
      filters: [{ field: "person", operator: "CONTAINS", values: [fixture.member.email] }],
    })
    assert.deepStrictEqual(search.data.items.map(item => item.id), [fixture.member.id])
  })

  void it("a member blocked in the organization loses the project", async() => {
    const person = await addOrganizationMember(fixture.organizationId, "project-blocked")
    const project = await createProject("Blocked", [{ userId: person.id, role: "ADMIN" }])
    await client.organizations.updateOrganizationUser({ handler: organization, userId: person.id, blocked: true })
    await loginAs(person.email)
    assert.strictEqual((await client.projects.getProject({ handler: { targetProjectId: project.id } })).status, 403)
  })

  void it("deleteProject: organization admins, inside their organization, once archived", async() => {
    const project = await createProject("Delete me")
    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.projects.deleteProject({ handler: organization, projectId: project.id })).status, 409, "not archived yet")
    await client.projects.updateProject({ handler: { targetProjectId: project.id }, status: "ARCHIVED" })
    const archivedOnes = await client.projects.listOrganizationProjects({ handler: organization, archived: true })
    assert.ok(archivedOnes.data.items.some(({ id }) => id === project.id))
    assert.ok(archivedOnes.data.items.every(({ status }) => status === "ARCHIVED"))
    const activeOnes = await client.projects.listOrganizationProjects({ handler: organization, archived: false })
    assert.ok(!activeOnes.data.items.some(({ id }) => id === project.id))
    await loginAs(leadAdmin.email)
    assert.strictEqual((await client.projects.deleteProject({ handler: organization, projectId: project.id })).status, 403)
    await loginAs(other.admin.email)
    assert.strictEqual(
      (await client.projects.deleteProject({ handler: { targetOrganizationId: other.organizationId }, projectId: project.id })).status,
      404,
    )
    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.projects.deleteProject({ handler: organization, projectId: project.id })).status, 200)
  })

  void it("deleteDepartment:409 while it leads a project, archived or not", async() => {
    await createProject("Holds the department")
    await loginAs(fixture.admin.email)
    const departmentId = lead.targetDepartmentId
    await client.departments.archiveDepartment({ handler: organization, departmentId })
    const { status, data } = await client.departments.deleteDepartment({ handler: organization, departmentId })
    assert.strictEqual(status, 409)
    assert.match((data as unknown as { message: string }).message, /Holds the department/)
    await client.departments.restoreDepartment({ handler: organization, departmentId })
  })
})
