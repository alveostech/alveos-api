import { ARCHIVED_PROJECT_DAYS, PROJECT_STATUS } from "$types/projects"
import service from "$utils/service"
import { deleteProjects } from "$domains/projects/projects"
import type { ScheduledJob } from "./boss"

const projectsService = service("projects")

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Deletes the projects archived more than `ARCHIVED_PROJECT_DAYS` before `now`, like `deleteProject`:
 * their issues stay, out of any project, and their members and knowledge go. A project archived before the date
 * was recorded starts counting now. Resolves to how many were deleted.
 */
export const deleteArchivedProjects = async(now = new Date()) => {
  await projectsService.update(
    (await projectsService.list({ where: { status: PROJECT_STATUS.ARCHIVED, archivedAt: { isNull: true } }, columns: { id: true } })).map(({ id }) => id),
    { archivedAt: now },
  )
  const expired = await projectsService.list({
    where: { status: PROJECT_STATUS.ARCHIVED, archivedAt: { lt: new Date(now.getTime() - ARCHIVED_PROJECT_DAYS * DAY_MS) } },
    columns: { id: true },
  })
  await deleteProjects(expired.map(({ id }) => id))
  return expired.length
}

/** Nightly, once the day's work is done. */
export const archivedProjectsJob: ScheduledJob = {
  name: "archived-projects",
  cron: "30 3 * * *",
  run: async() => {
    await deleteArchivedProjects()
  },
}
