import { deleteDepartment } from "$domains/departments/deleteDepartment"
import { deleteProjects } from "$domains/projects/projects"
import { PROJECT_STATUS } from "$types/projects"
import service from "$utils/service"
import type { ScheduledJob } from "./boss"

const organizationsService = service("organizations")
const projectsService = service("projects")
const departmentsService = service("departments")

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Deletes what each organization has kept archived longer than it chose: projects past its
 * `archivedProjectsRetentionDays` (their issues stay, out of the project), then departments past its
 * `archivedDepartmentsRetentionDays` (with everything in them; one still leading a project waits). An
 * organization that chose nothing (null, the default) keeps its archives until someone deletes them.
 * A project archived before the date was recorded starts counting now. Resolves to how many were deleted.
 */
export const deleteExpiredArchives = async(now = new Date()) => {
  await projectsService.update(
    (await projectsService.list({ where: { status: PROJECT_STATUS.ARCHIVED, archivedAt: { isNull: true } }, columns: { id: true } })).map(({ id }) => id),
    { archivedAt: now },
  )
  const before = (days: number) => new Date(now.getTime() - days * DAY_MS)
  const organizations = await organizationsService.list({
    where: { OR: [{ archivedProjectsRetentionDays: { isNotNull: true } }, { archivedDepartmentsRetentionDays: { isNotNull: true } }] },
    columns: { id: true, archivedProjectsRetentionDays: true, archivedDepartmentsRetentionDays: true },
  })

  let projects = 0
  let departments = 0
  for (const { id: organizationId, archivedProjectsRetentionDays, archivedDepartmentsRetentionDays } of organizations) {
    if (archivedProjectsRetentionDays !== null) {
      const expired = await projectsService.list({
        where: { organizationId, status: PROJECT_STATUS.ARCHIVED, archivedAt: { lt: before(archivedProjectsRetentionDays) } },
        columns: { id: true },
      })
      await deleteProjects(expired.map(({ id }) => id))
      projects += expired.length
    }
    if (archivedDepartmentsRetentionDays !== null) {
      const expired = await departmentsService.list({
        where: { organizationId, archivedAt: { lt: before(archivedDepartmentsRetentionDays) } },
        columns: { id: true },
      })
      for (const { id: departmentId } of expired) {
        // refused while it still leads projects: it's tried again the next night
        if ((await deleteDepartment({ organizationId, departmentId })).data) {
          departments++
        }
      }
    }
  }
  return { projects, departments }
}

/** Nightly, once the day's work is done. */
export const archivedProjectsJob: ScheduledJob = {
  name: "archived-projects",
  cron: "30 3 * * *",
  run: async() => {
    await deleteExpiredArchives()
  },
}
