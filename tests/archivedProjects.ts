import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { deleteArchivedProjects } from "$jobs/archivedProjects"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { createOrganizationFixture, loginAs } from "./_fixtures"

const DAY_MS = 24 * 60 * 60 * 1000

void describe("archived projects job", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let department: { targetDepartmentId: number }

  const createProject = async(name: string) => {
    const { status, data } = await client.projects.createProject({ handler: department, name, members: [{ userId: fixture.member.id, role: "ADMIN" }] })
    assert.strictEqual(status, 200, `createProject "${name}"`)
    return data
  }

  const archive = (projectId: number) =>
    client.projects.updateProject({ handler: { targetProjectId: projectId }, status: "ARCHIVED" })

  const archivedAt = async(projectId: number) => (await service("projects").get(projectId))?.archivedAt ?? null

  before(async() => {
    fixture = await createOrganizationFixture()
    await loginAs(fixture.admin.email)
    const { data } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name: "Development",
      template: "SUPPORT",
    })
    department = { targetDepartmentId: data.id }
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("archiving records when, restoring clears it", async() => {
    await loginAs(fixture.admin.email)
    const project = await createProject("Archived and back")
    await archive(project.id)
    assert.ok(await archivedAt(project.id))
    await client.projects.updateProject({ handler: { targetProjectId: project.id }, status: "ACTIVE" })
    assert.strictEqual(await archivedAt(project.id), null)
  })

  void it("deletes projects archived over 90 days ago; their issues stay, out of the project", async() => {
    await loginAs(fixture.admin.email)
    const old = await createProject("Archived long ago")
    const recent = await createProject("Archived last week")
    const typeId = (await client.issueTypes.listIssueTypes({ handler: department })).data.find(type => !type.hasRequester)?.id ?? 0
    const { data: issue } = await client.issues.createIssue({ handler: department, title: "Kept", typeId, priority: "LOW", projectId: old.id })
    await archive(old.id)
    await archive(recent.id)
    await service("projects").update(old.id, { archivedAt: new Date(Date.now() - 91 * DAY_MS) })
    await service("projects").update(recent.id, { archivedAt: new Date(Date.now() - 7 * DAY_MS) })

    assert.ok(await deleteArchivedProjects() >= 1)
    assert.strictEqual(await service("projects").get(old.id), null)
    assert.ok(await service("projects").get(recent.id))
    assert.strictEqual((await service("issues").get(issue.id))?.projectId, null)
  })

  void it("a project archived before the date was recorded starts counting now", async() => {
    await loginAs(fixture.admin.email)
    const legacy = await createProject("Archived before the column")
    await archive(legacy.id)
    await service("projects").update(legacy.id, { archivedAt: null })

    await deleteArchivedProjects()
    assert.ok(await service("projects").get(legacy.id), "not deleted")
    assert.ok(await archivedAt(legacy.id), "counting from now")
  })
})
