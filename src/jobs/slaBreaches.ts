import { slaOf, SLA_TYPE_COLUMNS } from "$domains/issues/sla"
import { sendTemplateEmail } from "$emails/index"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import { ISSUE_SLA_TARGET, ISSUE_STATUS_KIND } from "$types/issues"
import { appLinks } from "$utils/appLinks"
import { toLocale, withLocale } from "$utils/i18n"
import service from "$utils/service"
import type { ScheduledJob } from "./boss"

const issuesService = service("issues")
const departmentUsersService = service("departmentUsers")

const RECIPIENT_COLUMNS = { id: true, email: true, locale: true, blocked: true } as const

/** The department's unblocked admins, to tell about an issue nobody is assigned. */
const departmentAdmins = async(departmentId: number) =>
  (await departmentUsersService.list({
    where: { departmentId, role: DEPARTMENT_USER_ROLE.ADMIN, organizationUser: { blocked: false } },
    columns: {},
    with: { organizationUser: { columns: {}, with: { user: { columns: RECIPIENT_COLUMNS } } } },
  })).flatMap(({ organizationUser }) => (organizationUser?.user && !organizationUser.user.blocked ? [organizationUser.user] : []))

/**
 * Emails about the issues whose SLA target is breached at `now`: once per target, to the assignee,
 * or to the department's admins when nobody is assigned. Only running clocks breach: Waiting ones are
 * paused, Done ones are over. Resolves to how many issues were emailed about; throws after trying
 * every issue if any failed, so the job is retried for those.
 */
export const notifySlaBreaches = async(now = new Date()) => {
  const issues = await issuesService.list({
    where: {
      status: { kind: ISSUE_STATUS_KIND.OPEN },
      type: { slaEnabled: true },
      OR: [
        { firstResponseMinutes: { isNull: true }, firstResponseBreachNotifiedAt: { isNull: true } },
        { firstResponseMinutes: { isNotNull: true }, resolutionBreachNotifiedAt: { isNull: true } },
      ],
    },
    with: {
      status: { columns: { kind: true } },
      type: { columns: SLA_TYPE_COLUMNS },
      department: { columns: { name: true, issuePrefix: true } },
      assignee: { columns: RECIPIENT_COLUMNS },
    },
  })

  let notified = 0
  const failures: unknown[] = []
  for (const issue of issues) {
    const sla = slaOf(issue, now)
    if (!sla || new Date(sla.dueAt) > now) {
      continue
    }
    const assignee = issue.assignee && !issue.assignee.blocked ? issue.assignee : null
    const recipients = assignee ? [assignee] : await departmentAdmins(issue.departmentId)
    try {
      for (const recipient of recipients) {
        await withLocale(toLocale(recipient.locale), () => sendTemplateEmail({
          to: recipient.email,
          template: "SlaBreachEmail",
          params: {
            issue: `${issue.department.issuePrefix}-${issue.number} ${issue.title}`,
            target: sla.target,
            issueLink: appLinks.issue(issue.id),
            unassignedDepartment: assignee ? null : issue.department.name,
          },
        }))
      }
      await issuesService.update(issue.id, sla.target === ISSUE_SLA_TARGET.FIRST_RESPONSE
        ? { firstResponseBreachNotifiedAt: now }
        : { resolutionBreachNotifiedAt: now })
      notified += 1
    } catch (error) {
      failures.push(error)
    }
  }
  if (failures.length > 0) {
    throw new AggregateError(failures, `${failures.length} SLA breach notifications failed`)
  }
  return notified
}

/** Every five minutes: a breach is told within five minutes of happening. */
export const slaBreachesJob: ScheduledJob = {
  name: "sla-breaches",
  cron: "*/5 * * * *",
  run: async() => {
    await notifySlaBreaches()
  },
}
