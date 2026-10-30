import { issueHandlerSchema } from "./issues"
import service from "$utils/service"

const issueChecklistItemsService = service("issueChecklistItems")

const PERSON_COLUMNS = { id: true, name: true, avatarColor: true } as const

/** What an item shows, its owner resolved in the same query. */
export const CHECKLIST_ITEM_QUERY = {
  columns: { id: true, text: true, due: true, reminder: true, doneAt: true },
  with: { assignee: { columns: PERSON_COLUMNS } },
} as const

/** The body fields every route acting on one item shares. */
export const CHECKLIST_ITEM_BODY_PROPERTIES = {
  handler: issueHandlerSchema,
  issueId: { type: "number" },
  itemId: { type: "number" },
} as const

// at least one non-whitespace character
export const CHECKLIST_TEXT_SCHEMA = { type: "string", maxLength: 1000, pattern: "\\S" } as const

export const checklistOwnerError = "The owner must be a member of the issue's department"

/** The item, only if it belongs to `issueId`: an item of another issue is treated as not found. */
export const findChecklistItem = async(issueId: number, itemId: number) => {
  const [item] = await issueChecklistItemsService.list({ where: { id: itemId, issueId }, limit: 1, ...CHECKLIST_ITEM_QUERY })
  return item ?? null
}

/** A reminder goes out the morning an item is due: without a due date, there's none. */
export const reminderFor = (due: string | null, reminder: boolean) => due !== null && reminder
