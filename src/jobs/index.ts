import { archivedProjectsJob } from "./archivedProjects"
import { staleCreationDraftsJob } from "./staleCreationDrafts"
import { startJobs } from "./boss"
import { checklistRemindersJob } from "./checklistReminders"
import { issueSourceReviewsQueue } from "./issueSourceReviews"
import { knowledgeDocumentDraftsQueue } from "./knowledgeDocumentDrafts"
import { orphanTranscriptionsJob } from "./orphanTranscriptions"
import { slaBreachesJob } from "./slaBreaches"
import { transcriptionsQueue } from "./transcriptions"

// Every scheduled job: one file each, exporting its logic (for the tests) and its `ScheduledJob`
const JOBS = [checklistRemindersJob, archivedProjectsJob, slaBreachesJob, orphanTranscriptionsJob, staleCreationDraftsJob]
// Every queue of one-off jobs, sent with `enqueue`
const QUEUES = [issueSourceReviewsQueue, transcriptionsQueue, knowledgeDocumentDraftsQueue]

/** Starts pg-boss with every job; a failure is logged and leaves the API running without them. */
export const startScheduledJobs = () =>
  startJobs(JOBS, QUEUES).catch((error: unknown) => console.error("Scheduled jobs failed to start", error))
