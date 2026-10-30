import { count, inArray } from "drizzle-orm"
import { issueSharesTable } from "$schemas/IssueSharesTable"
import { db } from "$utils/drizzle/transaction"
import service from "$utils/service"

const issueSharesService = service("issueShares")

const PERSON_COLUMNS = { id: true, name: true, avatarColor: true } as const

/** Who an issue is shared with, first shared first. */
export const listSharedWith = async(issueId: number) => {
  const shares = await issueSharesService.list({
    where: { issueId },
    columns: { id: true },
    with: { user: { columns: PERSON_COLUMNS } },
  })
  return shares.map(share => share.user)
}

/** How many people each of the issues is shared with, by issue id. */
export const shareCounts = async(issueIds: number[]) => {
  if (issueIds.length === 0) {
    return new Map<number, number>()
  }
  const rows = await db()
    .select({ issueId: issueSharesTable.issueId, count: count() })
    .from(issueSharesTable)
    .where(inArray(issueSharesTable.issueId, issueIds))
    .groupBy(issueSharesTable.issueId)
  return new Map(rows.map(row => [row.issueId, row.count]))
}
