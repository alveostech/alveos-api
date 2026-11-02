import { sendTemplateEmail } from "$emails/index"
import { ISSUE_STATUS_KIND } from "$types/issues"
import { appLinks } from "$utils/appLinks"
import { toLocale, withLocale } from "$utils/i18n"
import service from "$utils/service"
import type { ScheduledJob } from "./boss"
import { jobsToday } from "./boss"

const issueChecklistItemsService = service("issueChecklistItems")

/**
 * Emails each owner their open checklist items due `today` that asked for a reminder, once per due
 * date, in the owner's language: one email per owner. Items on Done issues are left out, like in My
 * work. Resolves to how many emails went; throws after trying everyone if any failed, so the job is
 * retried for those (the ones that went aren't sent again).
 */
export const sendChecklistReminders = async(today: string) => {
  const items = await issueChecklistItemsService.list({
    where: {
      reminder: true,
      doneAt: { isNull: true },
      due: today,
      OR: [{ reminderSentOn: { isNull: true } }, { reminderSentOn: { ne: today } }],
      assignee: { blocked: false },
      issue: { status: { kind: { ne: ISSUE_STATUS_KIND.DONE } } },
    },
    columns: { id: true, text: true },
    with: {
      assignee: { columns: { id: true, email: true, locale: true } },
      issue: { columns: { id: true, title: true } },
    },
  })

  const byOwner = new Map<number, typeof items>()
  for (const item of items) {
    if (item.assignee) {
      byOwner.set(item.assignee.id, [...byOwner.get(item.assignee.id) ?? [], item])
    }
  }

  let sent = 0
  const failures: unknown[] = []
  for (const ownerItems of byOwner.values()) {
    const owner = ownerItems[0]?.assignee
    if (!owner) {
      continue
    }
    try {
      await withLocale(toLocale(owner.locale), () => sendTemplateEmail({
        to: owner.email,
        template: "ChecklistReminderEmail",
        params: {
          items: ownerItems.map(({ text, issue }) => ({ text, issueTitle: issue.title, issueLink: appLinks.issue(issue.id) })),
          myWorkLink: appLinks.myWork(),
        },
      }))
      await issueChecklistItemsService.update(ownerItems.map(({ id }) => id), { reminderSentOn: today })
      sent += 1
    } catch (error) {
      failures.push(error)
    }
  }
  if (failures.length > 0) {
    throw new AggregateError(failures, `${failures.length} checklist reminder emails failed`)
  }
  return sent
}

/** Hourly through the day: the first run is the morning's reminders, later ones catch reminders set during the day. */
export const checklistRemindersJob: ScheduledJob = {
  name: "checklist-reminders",
  cron: "0 7-20 * * *",
  run: async() => {
    await sendChecklistReminders(jobsToday())
  },
}
