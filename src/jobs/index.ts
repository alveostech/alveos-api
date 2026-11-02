import { archivedProjectsJob } from "./archivedProjects"
import { startJobs } from "./boss"
import { checklistRemindersJob } from "./checklistReminders"
import { slaBreachesJob } from "./slaBreaches"

// Every scheduled job: one file each, exporting its logic (for the tests) and its `ScheduledJob`
const JOBS = [checklistRemindersJob, archivedProjectsJob, slaBreachesJob]

/** Starts pg-boss with every job; a failure is logged and leaves the API running without them. */
export const startScheduledJobs = () =>
  startJobs(JOBS).catch((error: unknown) => console.error("Scheduled jobs failed to start", error))
