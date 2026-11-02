import { PgBoss } from "pg-boss"
import env from "$env"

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

boss.on("error", (error: unknown) => console.error("Scheduled jobs error", error))

/**
 * Starts pg-boss and schedules `jobs`. Every API instance works them, but a cron occurrence makes a
 * single job, so each run happens once; a failed run is retried by pg-boss.
 */
export const startJobs = async(jobs: ScheduledJob[]) => {
  await boss.start()
  for (const job of jobs) {
    if (!await boss.getQueue(job.name)) {
      await boss.createQueue(job.name)
    }
    // an occurrence missed while the API was down runs once when it's back
    await boss.schedule(job.name, job.cron, null, { tz: env.JOBS_TIMEZONE, missed: "once" })
    await boss.work(job.name, () => job.run())
  }
}

/** Today in `JOBS_TIMEZONE`, YYYY-MM-DD, like the due dates. */
export const jobsToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: env.JOBS_TIMEZONE }).format(new Date())
