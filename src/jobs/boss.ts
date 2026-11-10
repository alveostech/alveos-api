import { PgBoss } from "pg-boss"
import env from "$env"
import { isOrganizationSuspended } from "$utils/organizationSuspension"

/** A scheduled job: its queue, when it runs (cron, in `JOBS_TIMEZONE`), and what it does. */
export type ScheduledJob = {
  name: string
  cron: string
  run: () => Promise<void>
}

// Its own pool and its own schema: pg-boss creates and migrates "pgboss" itself, apart from Drizzle's
const boss = new PgBoss({
  host: env.POSTGRES_HOST,
  port: env.POSTGRES_PORT,
  user: env.POSTGRES_USER,
  password: env.POSTGRES_PASSWORD,
  database: env.POSTGRES_DB,
  schema: "pgboss",
  application_name: "alveos-api-jobs",
  max: 4,
})

/**
 * A queue of one-off jobs, each sent with `enqueue` and its data: what a job does, and how many times
 * a failed one is retried (with growing delays). `run` hears whether this attempt is the last.
 */
export type QueueJob<Data extends object> = {
  name: string
  retryLimit: number
  run: (data: Data, attempt: { last: boolean }) => Promise<void>
  /** The organization the job works for, if any: a blocked one's jobs wait (see SUSPENDED_DEFER_SECONDS). */
  organizationOf?: (data: Data) => Promise<number | null | undefined>
}

// A job of a blocked organization is sent again this much later, without using up a retry: it runs once unblocked
const SUSPENDED_DEFER_SECONDS = 15 * 60

boss.on("error", (error: unknown) => console.error("Scheduled jobs error", error))

/**
 * Starts pg-boss, works `queues` and schedules `jobs`. Every API instance works them, but a cron
 * occurrence (or a sent job) makes a single job, so each run happens once; a failed run is retried by pg-boss.
 */
export const startJobs = async(jobs: ScheduledJob[], queues: QueueJob<never>[]) => {
  await boss.start()
  for (const queue of queues) {
    if (!await boss.getQueue(queue.name)) {
      await boss.createQueue(queue.name)
    }
    await boss.work<never>(queue.name, async jobs => {
      for (const job of jobs) {
        const organizationId = await queue.organizationOf?.(job.data)
        if (organizationId && await isOrganizationSuspended(organizationId)) {
          await enqueue(queue, job.data, { startAfterSeconds: SUSPENDED_DEFER_SECONDS })
          continue
        }
        await queue.run(job.data, { last: job.retryCount >= queue.retryLimit })
      }
    })
  }
  for (const job of jobs) {
    if (!await boss.getQueue(job.name)) {
      await boss.createQueue(job.name)
    }
    // an occurrence missed while the API was down runs once when it's back
    await boss.schedule(job.name, job.cron, null, { tz: env.JOBS_TIMEZONE, missed: "once" })
    await boss.work(job.name, () => job.run())
  }
}

/**
 * Sends a job to `queue`, for whichever API instance works it first, at once or `startAfterSeconds` from now.
 * Throws when pg-boss didn't start.
 */
export const enqueue = async<Data extends object>(queue: QueueJob<Data>, data: Data, { startAfterSeconds }: { startAfterSeconds?: number } = {}) => {
  await boss.send(queue.name, data, { retryLimit: queue.retryLimit, retryDelay: 30, retryBackoff: true, startAfter: startAfterSeconds })
}

/** Today in `JOBS_TIMEZONE`, YYYY-MM-DD, like the due dates. */
export const jobsToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: env.JOBS_TIMEZONE }).format(new Date())
